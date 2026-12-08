import secrets
import hmac
import hashlib
import uuid
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.database.session import get_db
from app.core.config import is_local_dev_env, is_restricted_mock_env, settings
from app.core.security import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user
from app.models.user import (
    User, UserRole, UserAccountStatus, UserVerificationStatus,
    FarmerProfile, CustomerProfile, ShopkeeperProfile, PasswordResetToken,
    PhoneOTPVerification, RegistrationVerificationSession, DualRegistrationOTP
)
from app.models.farm import Farm
from app.schemas.auth import (
    UserRegister, UserLogin, Token, UserResponse, UserProfileUpdate,
    ForgotPasswordRequest, ForgotPasswordResponse,
    ResetPasswordRequest, ResetPasswordResponse,
    GoogleAuthRequest,
    SendOTPRequest, SendOTPResponse,
    VerifyOTPRequest, VerifyOTPResponse,
    LoginAccountLookupRequest, LoginAccountLookupResponse, RoleOption,
    RegistrationInitResponse, RegistrationSessionRequest,
    RegistrationVerifyOTPRequest, RegistrationVerificationStatusResponse,
    ChannelResendResponse, DevMockSMSOTPResponse
)
from app.services.sms_service import get_dev_mock_session_otp, get_sms_provider
from app.services.registration_otp_service import (
    CHANNEL_EMAIL,
    CHANNEL_SMS,
    build_status_response,
    compute_otp_hmac,
    load_session_and_user,
    mask_email,
    mask_phone,
    prepare_and_send_email_otp,
    prepare_and_send_initial_otps,
    resend_channel_otp,
    resend_email_otp,
    verify_channel_otp,
    verify_email_otp,
)
from app.utils.language_mapping import (
    LANGUAGE_SPECS,
    STATE_LANGUAGE_RULES,
    SUPPORTED_LANGUAGE_CODES,
    get_languages_for_state,
    get_primary_language_for_state,
    resolve_state_rule,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])

ROLE_DISPLAY_LABELS = {
    UserRole.FARMER: "Farmer",
    UserRole.CUSTOMER: "Buyer",
    UserRole.SHOPKEEPER: "Dealer",
    UserRole.ADMIN: "Admin",
}
PUBLIC_LOGIN_ROLES = {UserRole.FARMER, UserRole.CUSTOMER, UserRole.SHOPKEEPER}
ROLE_SORT_ORDER = {
    UserRole.FARMER: 0,
    UserRole.CUSTOMER: 1,
    UserRole.SHOPKEEPER: 2,
    UserRole.ADMIN: 3,
}
GENERIC_LOGIN_ERROR = "Incorrect email, mobile number, or password."


def _extract_indian_10digit(raw_phone: str) -> str | None:
    digits = "".join(ch for ch in (raw_phone or "") if ch.isdigit())
    if len(digits) == 10 and digits[0] in "6789":
        return digits
    if len(digits) == 12 and digits.startswith("91") and digits[2] in "6789":
        return digits[2:]
    if len(digits) == 11 and digits.startswith("0") and digits[1] in "6789":
        return digits[1:]
    return None


def _find_accounts_by_identifier(db: Session, raw_identifier: str) -> list[User]:
    clean = (raw_identifier or "").strip()
    if not clean:
        return []
    if "@" in clean:
        return (
            db.query(User)
            .filter(func.lower(User.email) == clean.lower())
            .order_by(User.id.asc())
            .all()
        )
    digits_10 = _extract_indian_10digit(clean)
    if digits_10:
        candidates = (
            db.query(User)
            .filter(User.phone_number.isnot(None), User.phone_number.contains(digits_10[-4:]))
            .order_by(User.id.asc())
            .all()
        )
        return [
            u
            for u in candidates
            if _extract_indian_10digit(u.phone_number or "") == digits_10
        ]
    return []

@router.post("/otp/send", response_model=SendOTPResponse)
def send_otp(req: SendOTPRequest, db: Session = Depends(get_db)):
    phone = req.phone_number.strip()

    # 1. Prevent sending OTP if active user with this phone already exists
    existing_user = db.query(User).filter(User.phone_number == phone, User.is_active == True).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A registered account with this mobile number already exists. Please log in or use another number."
        )

    now = datetime.now(timezone.utc)

    # 2. Enforce resend cooldown (60s)
    recent_otp = (
        db.query(PhoneOTPVerification)
        .filter(PhoneOTPVerification.phone_number == phone)
        .order_by(PhoneOTPVerification.created_at.desc())
        .first()
    )
    if recent_otp and recent_otp.created_at:
        created_utc = recent_otp.created_at.replace(tzinfo=timezone.utc) if recent_otp.created_at.tzinfo is None else recent_otp.created_at
        elapsed = (now - created_utc).total_seconds()
        if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
            wait_seconds = int(settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed)
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Please wait {wait_seconds} seconds before requesting a new OTP."
            )

    # 3. Enforce rate limit per hour (max 5 per hour)
    one_hour_ago = now - timedelta(hours=1)
    recent_records = (
        db.query(PhoneOTPVerification)
        .filter(PhoneOTPVerification.phone_number == phone)
        .order_by(PhoneOTPVerification.created_at.desc())
        .limit(20)
        .all()
    )
    count_last_hour = 0
    for r in recent_records:
        if r.created_at:
            r_created = r.created_at.replace(tzinfo=timezone.utc) if r.created_at.tzinfo is None else r.created_at
            if r_created >= one_hour_ago:
                count_last_hour += 1

    if count_last_hour >= settings.OTP_RATE_LIMIT_PER_HOUR:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many OTP requests for this phone number. Please try again after 1 hour."
        )

    # 4. Invalidate prior unconsumed OTPs for this phone number
    unconsumed = (
        db.query(PhoneOTPVerification)
        .filter(PhoneOTPVerification.phone_number == phone, PhoneOTPVerification.is_consumed == False)
        .all()
    )
    for u in unconsumed:
        u.is_consumed = True

    # 5. Cryptographically generate 6-digit OTP and HMAC
    otp = f"{secrets.randbelow(1000000):06d}"
    otp_hmac = hmac.new(settings.OTP_SECRET_KEY.encode(), otp.encode(), hashlib.sha256).hexdigest()
    request_id = f"otp_req_{uuid.uuid4().hex}"
    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)

    otp_record = PhoneOTPVerification(
        request_id=request_id,
        phone_number=phone,
        otp_hmac=otp_hmac,
        attempts_count=0,
        is_verified=False,
        is_consumed=False,
        expires_at=expires_at,
        created_at=now
    )
    db.add(otp_record)
    db.commit()

    # 6. Dispatch SMS via configured provider
    sms_provider = get_sms_provider()
    sent, err_msg = sms_provider.send_otp(phone, otp)
    if not sent:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to deliver OTP SMS: {err_msg or 'SMS gateway error'}"
        )

    return SendOTPResponse(
        request_id=request_id,
        message="Verification OTP has been sent successfully to your mobile number.",
        cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        success=True
    )

@router.post("/otp/verify", response_model=VerifyOTPResponse)
def verify_otp(req: VerifyOTPRequest, db: Session = Depends(get_db)):
    phone = req.phone_number.strip()
    request_id = req.request_id.strip()
    otp = req.otp.strip()

    now = datetime.now(timezone.utc)

    # 1. Lookup verification record
    rec = (
        db.query(PhoneOTPVerification)
        .filter(
            PhoneOTPVerification.request_id == request_id,
            PhoneOTPVerification.phone_number == phone
        )
        .first()
    )

    if not rec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP session. Please request a new verification code."
        )

    # 2. Check if consumed
    if rec.is_consumed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification request has already expired or been used. Please request a new code."
        )

    # 3. Check attempts count
    if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum verification attempts exceeded. Please request a new OTP."
        )

    # 4. Check expiration
    exp = rec.expires_at.replace(tzinfo=timezone.utc) if rec.expires_at.tzinfo is None else rec.expires_at
    if now > exp:
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification code has expired. Please request a new OTP."
        )

    # 5. Check HMAC
    expected_hmac = hmac.new(settings.OTP_SECRET_KEY.encode(), otp.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(rec.otp_hmac, expected_hmac):
        rec.attempts_count += 1
        if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
            rec.is_consumed = True
        db.commit()
        remaining = max(0, settings.OTP_MAX_ATTEMPTS - rec.attempts_count)
        if remaining > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid OTP code. {remaining} attempt(s) remaining."
            )
        else:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid OTP code. Maximum attempts exceeded. Please request a new code."
            )

    # 6. Mark verified and generate single-use token
    verification_token = f"pvtk_{secrets.token_urlsafe(32)}"
    rec.is_verified = True
    rec.verified_at = now
    rec.verification_token = verification_token
    rec.token_expires_at = now + timedelta(minutes=15)
    db.commit()

    return VerifyOTPResponse(
        message="Phone number verified successfully.",
        verification_token=verification_token,
        success=True
    )

@router.post("/register", response_model=RegistrationInitResponse)
def register(user_in: UserRegister, db: Session = Depends(get_db)):
    role_str = user_in.role.value if isinstance(user_in.role, UserRole) else str(user_in.role).upper()
    if role_str == "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot be created through public registration.",
        )

    try:
        assigned_role = UserRole(role_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid user role: {user_in.role}",
        )

    clean_email = str(user_in.email).strip().lower()
    role_label = ROLE_DISPLAY_LABELS.get(assigned_role, assigned_role.value)
    existing = (
        db.query(User)
        .filter(func.lower(User.email) == clean_email, User.role == assigned_role)
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"A {role_label} account with this email already exists.",
        )

    clean_phone = (user_in.phone_number or "").strip()
    if clean_phone:
        clean_digits = _extract_indian_10digit(clean_phone)
        same_role_phone_candidates = (
            db.query(User)
            .filter(User.role == assigned_role, User.phone_number.isnot(None))
            .all()
        )
        existing_phone = next(
            (
                u
                for u in same_role_phone_candidates
                if (u.phone_number or "").strip() == clean_phone
                or (clean_digits and _extract_indian_10digit(u.phone_number or "") == clean_digits)
            ),
            None,
        )
        if existing_phone:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"A {role_label} account with this mobile number already exists.",
            )

    try:
        hashed_pw = hash_password(user_in.password)
        new_user = User(
            email=clean_email,
            hashed_password=hashed_pw,
            full_name=user_in.full_name,
            phone_number=clean_phone or None,
            role=assigned_role,
            is_active=False,
            email_verified=False,
            phone_verified=False,
            status=UserAccountStatus.ACTIVE,
            preferred_language=user_in.preferred_language or get_primary_language_for_state(user_in.state),
            state=user_in.state,
            district=user_in.district,
            address=user_in.address,
            latitude=user_in.latitude,
            longitude=user_in.longitude,
        )
        db.add(new_user)
        db.flush()

        # Create role-specific profile inside the same transaction
        if new_user.role == UserRole.FARMER:
            land_area = float(user_in.total_land_area) if user_in.total_land_area is not None else 1.0
            irrig = user_in.irrigation_source or "Borewell"
            farmer_prof = FarmerProfile(
                user_id=new_user.id,
                total_land_area=land_area,
                irrigation_source=irrig,
                primary_crops=user_in.primary_crops or "Wheat, Rice, Tomato",
            )
            db.add(farmer_prof)
            db.flush()

            first_name = (new_user.full_name or "My").strip().split()[0]
            loc_name = f"{new_user.district or 'Farm'}, {new_user.state or ''}".strip(", ")
            farm = Farm(
                farmer_id=farmer_prof.id,
                name=f"{first_name}'s Farm",
                location_name=loc_name or f"{first_name}'s Land",
                state=new_user.state or "Maharashtra",
                district=new_user.district or "Pune",
                total_area_acres=land_area,
                water_source=irrig,
                irrigation_system=irrig,
                primary_soil_type="Alluvial",
                latitude=new_user.latitude,
                longitude=new_user.longitude,
            )
            db.add(farm)
        elif new_user.role == UserRole.CUSTOMER:
            cust_prof = CustomerProfile(user_id=new_user.id, delivery_address=user_in.address)
            db.add(cust_prof)
        elif new_user.role == UserRole.SHOPKEEPER:
            shop_prof = ShopkeeperProfile(user_id=new_user.id)
            db.add(shop_prof)

        session_id = f"reg_{secrets.token_urlsafe(24)}"
        email_masked = mask_email(clean_email)
        phone_masked = mask_phone(clean_phone)
        reg_session = RegistrationVerificationSession(
            session_id=session_id,
            user_id=new_user.id,
            email_masked=email_masked,
            phone_masked=phone_masked,
            is_completed=False,
        )
        db.add(reg_session)
        db.flush()

        prepare_and_send_email_otp(db, reg_session, new_user, clean_email)

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as e:
        db.rollback()
        raise e

    return RegistrationInitResponse(
        success=True,
        requires_verification=True,
        session_id=session_id,
        email_masked=email_masked,
        phone_masked=phone_masked,
        email_verified=False,
        phone_verified=False,
        account_activated=False,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        email_cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        sms_cooldown_seconds=0,
        message="A 6-digit verification OTP has been sent to your email address.",
    )


@router.get("/register/status/{session_id}", response_model=RegistrationVerificationStatusResponse)
def get_registration_verification_status(session_id: str, db: Session = Depends(get_db)):
    session, user = load_session_and_user(db, session_id)
    msg = (
        "Your AgriVision account is verified and active."
        if (user.is_active and user.email_verified)
        else "Please verify your email address to activate your account."
    )
    return build_status_response(db, session, user, msg)


@router.post("/register/verify-email", response_model=RegistrationVerificationStatusResponse)
def verify_registration_email(req: RegistrationVerifyOTPRequest, db: Session = Depends(get_db)):
    return verify_email_otp(db, req.session_id, req.otp)


@router.post("/register/resend-email-otp", response_model=ChannelResendResponse)
def resend_registration_email_otp(req: RegistrationSessionRequest, db: Session = Depends(get_db)):
    return resend_email_otp(db, req.session_id)


@router.post("/register/verify-mobile", response_model=RegistrationVerificationStatusResponse)
def verify_registration_mobile(req: RegistrationVerifyOTPRequest, db: Session = Depends(get_db)):
    return verify_channel_otp(db, req.session_id, CHANNEL_SMS, req.otp)


@router.post("/register/resend-mobile-otp", response_model=ChannelResendResponse)
def resend_registration_mobile_otp(req: RegistrationSessionRequest, db: Session = Depends(get_db)):
    return resend_channel_otp(db, req.session_id, CHANNEL_SMS)


@router.get("/dev/mock-sms-otp", response_model=DevMockSMSOTPResponse)
def get_dev_mock_sms_otp(
    request: Request,
    response: Response,
    session_id: str = Query(..., min_length=5),
    x_dev_mock_token: str | None = Header(default=None, alias="X-Dev-Mock-Token"),
    db: Session = Depends(get_db),
):
    """
    Local-development-only endpoint to inspect the simulated SMS OTP for a registration session.
    Strictly disabled in production, staging, Vercel, and non-mock SMS modes.
    Requires localhost origin and a configured X-Dev-Mock-Token header.
    """
    if (
        is_restricted_mock_env(settings.APP_ENV)
        or not is_local_dev_env(settings.APP_ENV)
        or (settings.SMS_PROVIDER or "").strip().lower() != "mock"
    ):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

    client_host = (request.client.host if request.client else "").strip().lower()
    forwarded_for = (request.headers.get("x-forwarded-for") or "").strip()
    if forwarded_for:
        first_hop = forwarded_for.split(",")[0].strip().lower()
        if first_hop not in {"127.0.0.1", "::1", "localhost"}:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Development mock OTP retrieval is restricted to localhost.",
            )

    if client_host not in {"127.0.0.1", "::1", "localhost", "testclient"}:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Development mock OTP retrieval is restricted to localhost.",
        )

    expected_token = (settings.DEV_MOCK_OTP_TOKEN or "").strip()
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="DEV_MOCK_OTP_TOKEN is not configured.",
        )

    provided_token = (x_dev_mock_token or "").strip()
    if not provided_token or not hmac.compare_digest(provided_token, expected_token):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing X-Dev-Mock-Token header.",
        )

    session, user = load_session_and_user(db, session_id)
    if user.phone_verified:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Mobile number is already verified for this registration session.",
        )

    active_sms_rec = (
        db.query(DualRegistrationOTP)
        .filter(
            DualRegistrationOTP.session_id == session.session_id,
            DualRegistrationOTP.channel == CHANNEL_SMS,
            DualRegistrationOTP.is_consumed == False,
        )
        .order_by(DualRegistrationOTP.created_at.desc(), DualRegistrationOTP.id.desc())
        .first()
    )
    if not active_sms_rec or not active_sms_rec.expires_at:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active pending mobile OTP found for this registration session.",
        )

    exp = (
        active_sms_rec.expires_at.replace(tzinfo=timezone.utc)
        if active_sms_rec.expires_at.tzinfo is None
        else active_sms_rec.expires_at
    )
    remaining_seconds = int((exp - datetime.now(timezone.utc)).total_seconds())
    if remaining_seconds <= 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Active mobile OTP has expired. Please request a new OTP.",
        )

    mock_rec = get_dev_mock_session_otp(session.session_id)
    mock_otp = str((mock_rec or {}).get("otp") or "")
    if not mock_otp:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Development mock SMS OTP record is unavailable for this session.",
        )

    expected_hmac = compute_otp_hmac(session.session_id, CHANNEL_SMS, active_sms_rec.target, mock_otp)
    if not hmac.compare_digest(expected_hmac, active_sms_rec.otp_hmac):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Development mock SMS OTP does not match the active session code.",
        )

    response.headers["Cache-Control"] = "no-store"
    return DevMockSMSOTPResponse(
        success=True,
        session_id=session.session_id,
        channel=CHANNEL_SMS,
        phone_masked=session.phone_masked,
        otp=mock_otp,
        expires_in_seconds=remaining_seconds,
        note="Development-only simulated SMS OTP. Disabled outside local development.",
    )


@router.post("/login/accounts", response_model=LoginAccountLookupResponse)
def lookup_login_accounts(req: LoginAccountLookupRequest, db: Session = Depends(get_db)):
    """
    Pre-password role discovery for multi-account login.
    Security guarantee:
    - Returns ONLY non-PII public role choices when 2+ roles exist for the identifier.
    - Returns identical multiple_accounts=False responses for 0 or 1 account.
    - Never returns user IDs, full names, phone numbers, emails, account status, or ADMIN accounts.
    """
    accounts = _find_accounts_by_identifier(db, req.identifier)
    distinct_public_roles = sorted(
        {u.role for u in accounts if u.role in PUBLIC_LOGIN_ROLES},
        key=lambda r: ROLE_SORT_ORDER.get(r, 99),
    )
    if len(distinct_public_roles) < 2:
        return LoginAccountLookupResponse(multiple_accounts=False, prompt="", roles=[])

    return LoginAccountLookupResponse(
        multiple_accounts=True,
        prompt="Which account would you like to access?",
        roles=[
            RoleOption(role=r, label=ROLE_DISPLAY_LABELS.get(r, r.value))
            for r in distinct_public_roles
        ],
    )


@router.post("/login", response_model=Token)
def login(user_in: UserLogin, db: Session = Depends(get_db)):
    raw_identifier = (user_in.identifier if user_in.identifier is not None else user_in.email) or ""
    accounts = _find_accounts_by_identifier(db, raw_identifier)

    if not accounts:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=GENERIC_LOGIN_ERROR,
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user_in.role is not None:
        role_candidates = [u for u in accounts if u.role == user_in.role]
        matched = [u for u in role_candidates if verify_password(user_in.password, u.hashed_password)]
        if not matched:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=GENERIC_LOGIN_ERROR,
                headers={"WWW-Authenticate": "Bearer"},
            )
        user = matched[0]
    else:
        pw_matched = [u for u in accounts if verify_password(user_in.password, u.hashed_password)]
        if not pw_matched:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=GENERIC_LOGIN_ERROR,
                headers={"WWW-Authenticate": "Bearer"},
            )
        distinct_roles = {u.role for u in accounts}
        if len(distinct_roles) > 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Multiple accounts exist for this email or mobile number. Please select an account role to continue.",
            )
        user = pw_matched[0]
    if not user.is_active:
        if not user.email_verified:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Email verification pending. Please verify your email address before logging in.",
            )
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="User account is deactivated")

    # Account Moderation Status Check on Login
    if user.status == UserAccountStatus.BLOCKED:
        reason_text = f" Reason: {user.blocked_reason}" if user.blocked_reason else ""
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Your AgriVision account has been permanently blocked.{reason_text} Please contact support."
        )

    if user.status == UserAccountStatus.SUSPENDED:
        now_utc = datetime.now(timezone.utc)
        if user.suspension_until:
            susp_until = user.suspension_until.replace(tzinfo=timezone.utc) if user.suspension_until.tzinfo is None else user.suspension_until
            if now_utc < susp_until:
                formatted_until = susp_until.strftime("%Y-%m-%d %H:%M UTC")
                reason_text = f" Reason: {user.blocked_reason}" if user.blocked_reason else ""
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Your account is temporarily suspended until {formatted_until}.{reason_text} Please contact support."
                )
            else:
                user.status = UserAccountStatus.ACTIVE
                user.suspension_until = None
                user.blocked_reason = None
                db.commit()
                db.refresh(user)

    token = create_access_token(subject=user.id, role=user.role.value)
    return Token(
        access_token=token,
        role=user.role,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        preferred_language=user.preferred_language or "en",
        status=user.status
    )

@router.get("/language-options")
def get_state_language_options(state: str | None = Query(default=None)):
    """Return Indian states/UTs and prioritized regional language choices for a given state."""
    rule = resolve_state_rule(state)
    return {
        "state": rule.state if rule else state,
        "primary_language": rule.primary_language if rule else "en",
        "languages": get_languages_for_state(state),
        "states": [r.state for r in STATE_LANGUAGE_RULES],
        "supported_codes": sorted(SUPPORTED_LANGUAGE_CODES),
    }


@router.get("/me", response_model=UserResponse)
def get_current_user_profile(current_user: User = Depends(get_current_user)):
    return current_user

@router.put("/profile", response_model=UserResponse)
def update_profile(
    profile_in: UserProfileUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if profile_in.full_name is not None:
        current_user.full_name = profile_in.full_name
    if profile_in.phone_number is not None:
        current_user.phone_number = profile_in.phone_number
    if profile_in.preferred_language is not None:
        current_user.preferred_language = profile_in.preferred_language
    if profile_in.address is not None:
        current_user.address = profile_in.address
    if profile_in.state is not None:
        current_user.state = profile_in.state
    if profile_in.district is not None:
        current_user.district = profile_in.district
    if profile_in.latitude is not None:
        current_user.latitude = profile_in.latitude
    if profile_in.longitude is not None:
        current_user.longitude = profile_in.longitude
    if profile_in.avatar_url is not None:
        current_user.avatar_url = profile_in.avatar_url

    db.commit()
    db.refresh(current_user)
    return current_user


@router.post("/forgot-password", response_model=ForgotPasswordResponse)
def forgot_password(req: ForgotPasswordRequest, db: Session = Depends(get_db)):
    """
    Initiates a password recovery request.
    Security guarantee: Never reveals whether an email is registered (anti-enumeration).
    Generates a secure, time-limited single-use token (valid for 15 minutes).
    """
    import secrets
    import hashlib
    from datetime import timedelta

    email_normalized = req.email.strip().lower()
    fp_candidates = (
        db.query(User)
        .filter(func.lower(User.email) == email_normalized)
        .order_by(User.id.asc())
        .all()
    )
    if req.role is not None:
        fp_candidates = [u for u in fp_candidates if u.role == req.role]
    user = fp_candidates[0] if len(fp_candidates) == 1 else None

    generic_msg = "If an account with this email exists, password reset instructions have been sent."

    if user and user.is_active and user.status != UserAccountStatus.BLOCKED:
        # Invalidate any existing unused reset tokens for this user
        db.query(PasswordResetToken).filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.is_used == False
        ).update({"is_used": True})

        # Generate cryptographically secure random token
        raw_token = secrets.token_urlsafe(32)
        token_hash = hashlib.sha256(raw_token.encode("utf-8")).hexdigest()
        expires_at = datetime.now(timezone.utc) + timedelta(minutes=15)

        reset_record = PasswordResetToken(
            user_id=user.id,
            token_hash=token_hash,
            expires_at=expires_at,
            is_used=False
        )
        db.add(reset_record)
        db.commit()

        # If SMTP is configured, send the email; otherwise log to server console for local dev
        smtp_sender = (settings.SMTP_EMAIL or settings.SMTP_USER or '').strip()
        if settings.SMTP_HOST and smtp_sender and settings.SMTP_PASSWORD:
            try:
                import smtplib
                from email.mime.text import MIMEText
                reset_url = f"http://localhost:5173/forgot-password?token={raw_token}"
                msg = MIMEText(
                    f"Hello {user.full_name},\n\n"
                    f"You requested to reset your AgriVision account password.\n"
                    f"Click the link below to reset your password (valid for 15 minutes):\n"
                    f"{reset_url}\n\n"
                    f"If you did not request this, please ignore this email.\n\n"
                    f"— AgriVision Security Team"
                )
                msg["Subject"] = "AgriVision Password Reset Request"
                from_name = (settings.SMTP_FROM_NAME or settings.EMAILS_FROM_NAME or "AgriVision").strip()
                msg["From"] = f"{from_name} <{smtp_sender or settings.EMAILS_FROM_EMAIL}>"
                msg["To"] = user.email

                with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
                    server.starttls()
                    server.login(smtp_sender, settings.SMTP_PASSWORD)
                    server.send_message(msg)
            except Exception as err:
                print(f"[AgriVision SMTP Error]: Could not send reset email to {user.email}: {err}")
        else:
            print(f"[AgriVision Auth] Password reset requested for {user.email}.")
            print(f"[AgriVision Auth] Reset URL: http://localhost:5173/forgot-password?token={raw_token}")

    return ForgotPasswordResponse(message=generic_msg, success=True)


@router.post("/reset-password", response_model=ResetPasswordResponse)
def reset_password(req: ResetPasswordRequest, db: Session = Depends(get_db)):
    """
    Validates a password reset token and updates the user's password.
    Tokens are single-use, time-limited, and invalidated immediately upon use.
    """
    import hashlib

    token_hash = hashlib.sha256(req.token.strip().encode("utf-8")).hexdigest()
    now_utc = datetime.now(timezone.utc)

    reset_record = db.query(PasswordResetToken).filter(
        PasswordResetToken.token_hash == token_hash
    ).first()

    if not reset_record or reset_record.is_used:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset token is invalid or has already been used."
        )

    rec_expires = (
        reset_record.expires_at.replace(tzinfo=timezone.utc)
        if reset_record.expires_at.tzinfo is None
        else reset_record.expires_at
    )
    if now_utc > rec_expires:
        reset_record.is_used = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This password reset token has expired. Please request a new one."
        )

    user = db.query(User).filter(User.id == reset_record.user_id).first()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The user account associated with this token is inactive or no longer exists."
        )

    # Update password and invalidate token
    user.hashed_password = hash_password(req.new_password)
    reset_record.is_used = True
    db.commit()

    return ResetPasswordResponse(
        message="Your password has been successfully reset. You can now sign in with your new password.",
        success=True
    )


@router.post("/google", response_model=Token)
def google_login(req: GoogleAuthRequest, db: Session = Depends(get_db)):
    """
    Authenticate users using Google Identity Services.
    Verify Google's ID token before allowing login.
    """

    # 1. Get Google credential
    token_str = (req.credential or req.id_token or "").strip()

    if not token_str:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Google credential is required."
        )

    # 2. Get Google Client ID
    google_client_id = (settings.GOOGLE_CLIENT_ID or "").strip()

    if not google_client_id:
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="Google login is not configured on the server."
        )

    # 3. Verify Google ID token
    try:
        from google.oauth2 import id_token
        from google.auth.transport import requests as google_requests

        id_info = id_token.verify_oauth2_token(
            token_str,
            google_requests.Request(),
            google_client_id
        )

        # Check Google token issuer
        issuer = id_info.get("iss")

        if issuer not in (
            "accounts.google.com",
            "https://accounts.google.com"
        ):
            raise ValueError("Invalid Google token issuer.")

        # Check verified email
        email = id_info.get("email")

        if not email or id_info.get("email_verified") is not True:
            raise ValueError("Google email is not verified.")

        email = email.strip().lower()

        # Get Google profile information
        name = (
            id_info.get("name")
            or id_info.get("given_name")
            or email.split("@")[0]
        )

        avatar = id_info.get("picture")

    except HTTPException:
        raise

    except Exception as err:
        print(
            f"[Google Auth Error] {type(err).__name__}: {err}"
        )

        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google authentication failed. Please try again."
        )

    # 4. Find existing AgriVision account (prefer CUSTOMER for Google SSO if multiple roles share email)
    google_matches = (
        db.query(User)
        .filter(func.lower(User.email) == email)
        .order_by(User.id.asc())
        .all()
    )
    user = next((u for u in google_matches if u.role == UserRole.CUSTOMER), google_matches[0] if google_matches else None)

    # 5. Create a new account if it does not exist
    if not user:
        try:
            random_password = secrets.token_urlsafe(24)

            user = User(
                email=email,
                hashed_password=hash_password(random_password),
                full_name=name,
                avatar_url=avatar,
                role=UserRole.CUSTOMER,
                status=UserAccountStatus.ACTIVE,
                verification_status=UserVerificationStatus.VERIFIED,
                is_active=True,
                email_verified=True,
                preferred_language="en"
            )

            db.add(user)
            db.flush()

            customer_profile = CustomerProfile(
                user_id=user.id
            )

            db.add(customer_profile)

            db.commit()
            db.refresh(user)

        except Exception as err:
            db.rollback()

            print(
                f"[Google Registration Error] {type(err).__name__}: {err}"
            )

            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Unable to create your AgriVision account."
            )

    # 6. Check existing account status
    else:
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your account is deactivated."
            )

        if user.status == UserAccountStatus.BLOCKED:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your AgriVision account is blocked."
            )

        if user.status == UserAccountStatus.SUSPENDED:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Your AgriVision account is suspended."
            )

        # Update Google profile picture if missing
        if avatar and not user.avatar_url:
            user.avatar_url = avatar
            db.commit()
            db.refresh(user)

    # 7. Generate AgriVision access token
    jwt_token = create_access_token(
        subject=user.id,
        role=user.role.value
    )

    # 8. Return login response
    return Token(
        access_token=jwt_token,
        role=user.role,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        preferred_language=user.preferred_language or "en",
        status=user.status
    )