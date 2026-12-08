import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Tuple

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.user import (
    DualRegistrationOTP,
    RegistrationVerificationSession,
    User,
)
from app.schemas.auth import (
    ChannelResendResponse,
    RegistrationVerificationStatusResponse,
)
from app.services.email_service import get_email_provider
from app.services.sms_service import get_sms_provider, mock_sms_session_context

CHANNEL_EMAIL = "EMAIL"
CHANNEL_SMS = "SMS"


def _as_utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt


def mask_email(email: str) -> str:
    clean = (email or "").strip()
    if "@" not in clean:
        return "***"
    local, domain = clean.split("@", 1)
    if len(local) <= 1:
        masked_local = "*"
    elif len(local) == 2:
        masked_local = f"{local[0]}*"
    else:
        masked_local = f"{local[0]}{'*' * min(len(local) - 2, 5)}{local[-1]}"
    return f"{masked_local}@{domain}"


def mask_phone(phone: str | None) -> str:
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    if not digits:
        return ""
    if len(digits) >= 4:
        return f"******{digits[-4:]}"
    return "******"


def generate_numeric_otp() -> str:
    return f"{secrets.randbelow(1000000):06d}"


def compute_otp_hmac(session_id: str, channel: str, target: str, otp: str) -> str:
    payload = f"{session_id}:{channel}:{target}:{otp}".encode("utf-8")
    return hmac.new(settings.OTP_SECRET_KEY.encode("utf-8"), payload, hashlib.sha256).hexdigest()


def _latest_otp_record(
    db: Session, session_id: str, channel: str, only_active: bool = False
) -> DualRegistrationOTP | None:
    query = db.query(DualRegistrationOTP).filter(
        DualRegistrationOTP.session_id == session_id,
        DualRegistrationOTP.channel == channel,
    )
    if only_active:
        query = query.filter(DualRegistrationOTP.is_consumed == False)
    return query.order_by(DualRegistrationOTP.created_at.desc(), DualRegistrationOTP.id.desc()).first()


def _remaining_cooldown(db: Session, session_id: str, channel: str, now: datetime) -> int:
    rec = _latest_otp_record(db, session_id, channel, only_active=False)
    if not rec or not rec.created_at:
        return 0
    elapsed = (now - _as_utc(rec.created_at)).total_seconds()
    if elapsed < settings.OTP_RESEND_COOLDOWN_SECONDS:
        return max(1, int(settings.OTP_RESEND_COOLDOWN_SECONDS - elapsed))
    return 0


def _remaining_expiry(db: Session, session_id: str, channel: str, now: datetime) -> int:
    rec = _latest_otp_record(db, session_id, channel, only_active=True)
    if not rec or not rec.expires_at:
        return 0
    remaining = (_as_utc(rec.expires_at) - now).total_seconds()
    return max(0, int(remaining))


def _enforce_rate_limit(db: Session, channel: str, target: str, now: datetime) -> None:
    one_hour_ago = now - timedelta(hours=1)
    recent_records = (
        db.query(DualRegistrationOTP)
        .filter(
            DualRegistrationOTP.channel == channel,
            DualRegistrationOTP.target == target,
        )
        .order_by(DualRegistrationOTP.created_at.desc())
        .limit(25)
        .all()
    )
    count_last_hour = sum(
        1 for rec in recent_records if rec.created_at and _as_utc(rec.created_at) >= one_hour_ago
    )
    if count_last_hour >= settings.OTP_RATE_LIMIT_PER_HOUR:
        target_label = "email address" if channel == CHANNEL_EMAIL else "mobile number"
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Too many OTP requests for this {target_label}. Please try again after 1 hour.",
        )


def _invalidate_previous_otps(db: Session, session_id: str, channel: str) -> None:
    unconsumed = (
        db.query(DualRegistrationOTP)
        .filter(
            DualRegistrationOTP.session_id == session_id,
            DualRegistrationOTP.channel == channel,
            DualRegistrationOTP.is_consumed == False,
        )
        .all()
    )
    for rec in unconsumed:
        rec.is_consumed = True


def _dispatch_email_otp(
    email: str,
    full_name: str,
    otp: str,
) -> Tuple[bool, str | None]:
    return get_email_provider().send_otp(
        email=email,
        full_name=full_name,
        otp=otp,
        expire_minutes=settings.OTP_EXPIRE_MINUTES,
    )


def _dispatch_sms_otp(
    target: str,
    otp: str,
    session_id: str | None = None,
) -> Tuple[bool, str | None]:
    with mock_sms_session_context(session_id):
        return get_sms_provider().send_otp(phone_number=target, otp=otp)


def build_status_response(
    db: Session,
    session: RegistrationVerificationSession,
    user: User,
    message: str,
) -> RegistrationVerificationStatusResponse:
    now = datetime.now(timezone.utc)
    return RegistrationVerificationStatusResponse(
        success=True,
        session_id=session.session_id,
        email_masked=session.email_masked,
        phone_masked=session.phone_masked,
        email_verified=bool(user.email_verified),
        phone_verified=bool(user.phone_verified),
        account_activated=bool(user.is_active and user.email_verified),
        email_cooldown_seconds=0 if user.email_verified else _remaining_cooldown(db, session.session_id, CHANNEL_EMAIL, now),
        email_expires_in_seconds=0 if user.email_verified else _remaining_expiry(db, session.session_id, CHANNEL_EMAIL, now),
        sms_cooldown_seconds=0 if user.phone_verified else _remaining_cooldown(db, session.session_id, CHANNEL_SMS, now),
        sms_expires_in_seconds=0 if user.phone_verified else _remaining_expiry(db, session.session_id, CHANNEL_SMS, now),
        message=message,
    )


def load_session_and_user(
    db: Session, session_id: str
) -> Tuple[RegistrationVerificationSession, User]:
    clean_sid = (session_id or "").strip()
    session = (
        db.query(RegistrationVerificationSession)
        .filter(RegistrationVerificationSession.session_id == clean_sid)
        .first()
    )
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification session not found or has expired. Please register again.",
        )
    user = db.query(User).filter(User.id == session.user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Associated user account not found.",
        )
    return session, user


def prepare_and_send_email_otp(
    db: Session,
    session: RegistrationVerificationSession,
    user: User,
    clean_email: str,
) -> None:
    """
    Creates and dispatches the Email OTP inside the caller's open DB transaction.
    Caller must commit on success or rollback on raised HTTPException.
    """
    now = datetime.now(timezone.utc)
    target_email = clean_email.strip().lower()
    _enforce_rate_limit(db, CHANNEL_EMAIL, target_email, now)

    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    email_otp = generate_numeric_otp()

    db.add(
        DualRegistrationOTP(
            session_id=session.session_id,
            user_id=user.id,
            channel=CHANNEL_EMAIL,
            target=target_email,
            otp_hmac=compute_otp_hmac(session.session_id, CHANNEL_EMAIL, target_email, email_otp),
            attempts_count=0,
            is_verified=False,
            is_consumed=False,
            expires_at=expires_at,
            created_at=now,
        )
    )
    db.flush()

    email_ok, email_err = _dispatch_email_otp(
        email=target_email,
        full_name=user.full_name,
        otp=email_otp,
    )
    if not email_ok:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send verification email: {email_err or 'Email delivery error'}",
        )


def prepare_and_send_initial_otps(
    db: Session,
    session: RegistrationVerificationSession,
    user: User,
    clean_phone: str,
) -> None:
    """
    Creates and dispatches the Mobile OTP inside the caller's open DB transaction.
    Caller must commit on success or rollback on raised HTTPException.
    """
    now = datetime.now(timezone.utc)
    _enforce_rate_limit(db, CHANNEL_SMS, clean_phone, now)

    expires_at = now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES)
    sms_otp = generate_numeric_otp()

    db.add(
        DualRegistrationOTP(
            session_id=session.session_id,
            user_id=user.id,
            channel=CHANNEL_SMS,
            target=clean_phone,
            otp_hmac=compute_otp_hmac(session.session_id, CHANNEL_SMS, clean_phone, sms_otp),
            attempts_count=0,
            is_verified=False,
            is_consumed=False,
            expires_at=expires_at,
            created_at=now,
        )
    )
    db.flush()

    sms_ok, sms_err = _dispatch_sms_otp(
        clean_phone,
        sms_otp,
        session_id=session.session_id,
    )
    if not sms_ok:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to send SMS OTP: {sms_err or 'SMS delivery error'}",
        )


def resend_email_otp(
    db: Session,
    session_id: str,
) -> ChannelResendResponse:
    session, user = load_session_and_user(db, session_id)

    if user.email_verified and not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    if user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your email address is already verified.",
        )

    target = (user.email or "").strip().lower()
    now = datetime.now(timezone.utc)

    wait_seconds = _remaining_cooldown(db, session.session_id, CHANNEL_EMAIL, now)
    if wait_seconds > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait_seconds} seconds before requesting a new OTP.",
        )

    _enforce_rate_limit(db, CHANNEL_EMAIL, target, now)

    try:
        _invalidate_previous_otps(db, session.session_id, CHANNEL_EMAIL)
        otp = generate_numeric_otp()
        db.add(
            DualRegistrationOTP(
                session_id=session.session_id,
                user_id=user.id,
                channel=CHANNEL_EMAIL,
                target=target,
                otp_hmac=compute_otp_hmac(session.session_id, CHANNEL_EMAIL, target, otp),
                attempts_count=0,
                is_verified=False,
                is_consumed=False,
                expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
                created_at=now,
            )
        )
        db.flush()

        sent, err_msg = _dispatch_email_otp(
            email=target,
            full_name=user.full_name,
            otp=otp,
        )
        if not sent:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to send verification email: {err_msg or 'Email delivery error'}",
            )

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise exc

    return ChannelResendResponse(
        success=True,
        channel=CHANNEL_EMAIL,
        cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        message="A new 6-digit OTP has been sent to your email address.",
    )


def verify_email_otp(
    db: Session,
    session_id: str,
    otp: str,
) -> RegistrationVerificationStatusResponse:
    session, user = load_session_and_user(db, session_id)
    now = datetime.now(timezone.utc)
    clean_otp = otp.strip()

    if user.email_verified and not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated.",
        )

    if user.email_verified and user.is_active:
        return build_status_response(db, session, user, "Email address is already verified and account is active.")

    rec = _latest_otp_record(db, session.session_id, CHANNEL_EMAIL, only_active=False)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found. Please request a new verification code.",
        )

    if rec.is_consumed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This OTP has expired or has already been used. Please request a new code.",
        )

    if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum incorrect attempts reached. Please request a new OTP.",
        )

    if now > _as_utc(rec.expires_at):
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification OTP has expired. Please request a new code.",
        )

    target = (user.email or "").strip().lower()
    expected_hmac = compute_otp_hmac(session.session_id, CHANNEL_EMAIL, target, clean_otp)
    if not hmac.compare_digest(rec.otp_hmac, expected_hmac):
        rec.attempts_count += 1
        if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
            rec.is_consumed = True
        db.commit()
        remaining = max(0, settings.OTP_MAX_ATTEMPTS - rec.attempts_count)
        if remaining > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid OTP code. {remaining} attempt(s) remaining.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP code. Maximum attempts exceeded. Please request a new OTP.",
        )

    rec.is_verified = True
    rec.is_consumed = True
    rec.verified_at = now

    user.email_verified = True
    user.email_verified_at = now
    user.is_active = True
    session.is_completed = True
    session.completed_at = now

    db.commit()
    db.refresh(user)
    db.refresh(session)

    try:
        from app.services.notification_service import notify_verification_request
        notify_verification_request(db, user)
    except Exception:
        pass

    return build_status_response(
        db,
        session,
        user,
        "Email address verified! Your AgriVision account is now active.",
    )


def resend_channel_otp(
    db: Session,
    session_id: str,
    channel: str = CHANNEL_SMS,
) -> ChannelResendResponse:
    if channel != CHANNEL_SMS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only mobile OTP verification is enabled for registration.",
        )

    session, user = load_session_and_user(db, session_id)

    if user.phone_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your mobile number is already verified.",
        )

    target = (user.phone_number or "").strip()
    now = datetime.now(timezone.utc)

    wait_seconds = _remaining_cooldown(db, session.session_id, CHANNEL_SMS, now)
    if wait_seconds > 0:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Please wait {wait_seconds} seconds before requesting a new OTP.",
        )

    _enforce_rate_limit(db, CHANNEL_SMS, target, now)

    try:
        _invalidate_previous_otps(db, session.session_id, CHANNEL_SMS)
        otp = generate_numeric_otp()
        db.add(
            DualRegistrationOTP(
                session_id=session.session_id,
                user_id=user.id,
                channel=CHANNEL_SMS,
                target=target,
                otp_hmac=compute_otp_hmac(session.session_id, CHANNEL_SMS, target, otp),
                attempts_count=0,
                is_verified=False,
                is_consumed=False,
                expires_at=now + timedelta(minutes=settings.OTP_EXPIRE_MINUTES),
                created_at=now,
            )
        )
        db.flush()

        sent, err_msg = _dispatch_sms_otp(
            target,
            otp,
            session_id=session.session_id,
        )
        if not sent:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_502_BAD_GATEWAY,
                detail=f"Failed to send SMS OTP: {err_msg or 'Delivery gateway error'}",
            )

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception as exc:
        db.rollback()
        raise exc

    return ChannelResendResponse(
        success=True,
        channel=CHANNEL_SMS,
        cooldown_seconds=settings.OTP_RESEND_COOLDOWN_SECONDS,
        expires_in_seconds=settings.OTP_EXPIRE_MINUTES * 60,
        message="A new 6-digit OTP has been sent to your mobile number.",
    )


def verify_channel_otp(
    db: Session,
    session_id: str,
    channel: str,
    otp: str,
) -> RegistrationVerificationStatusResponse:
    if channel != CHANNEL_SMS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only mobile OTP verification is enabled for registration.",
        )

    session, user = load_session_and_user(db, session_id)
    now = datetime.now(timezone.utc)
    clean_otp = otp.strip()

    if user.phone_verified and user.is_active:
        return build_status_response(db, session, user, "Mobile number is already verified and account is active.")

    rec = _latest_otp_record(db, session.session_id, CHANNEL_SMS, only_active=False)
    if not rec:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found. Please request a new verification code.",
        )

    if rec.is_consumed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This OTP has expired or has already been used. Please request a new code.",
        )

    if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Maximum incorrect attempts reached. Please request a new OTP.",
        )

    if now > _as_utc(rec.expires_at):
        rec.is_consumed = True
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Verification OTP has expired. Please request a new code.",
        )

    target = (user.phone_number or "").strip()
    expected_hmac = compute_otp_hmac(session.session_id, CHANNEL_SMS, target, clean_otp)
    if not hmac.compare_digest(rec.otp_hmac, expected_hmac):
        rec.attempts_count += 1
        if rec.attempts_count >= settings.OTP_MAX_ATTEMPTS:
            rec.is_consumed = True
        db.commit()
        remaining = max(0, settings.OTP_MAX_ATTEMPTS - rec.attempts_count)
        if remaining > 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Invalid OTP code. {remaining} attempt(s) remaining.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid OTP code. Maximum attempts exceeded. Please request a new OTP.",
        )

    rec.is_verified = True
    rec.is_consumed = True
    rec.verified_at = now

    user.phone_verified = True
    user.phone_verified_at = now
    user.is_active = True
    session.is_completed = True
    session.completed_at = now

    db.commit()
    db.refresh(user)
    db.refresh(session)

    try:
        from app.services.notification_service import notify_verification_request
        notify_verification_request(db, user)
    except Exception:
        pass

    return build_status_response(
        db,
        session,
        user,
        "Mobile number verified! Your AgriVision account is now active.",
    )
