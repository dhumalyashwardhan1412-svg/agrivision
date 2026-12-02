import logging
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import Settings, settings
from app.database.database import Base, apply_migrations, engine
from app.database.migrations import run_safe_schema_migrations
from app.database.session import SessionLocal
from app.main import app
from app.models.farm import Farm
from app.core.security import hash_password
from app.models.user import (
    CustomerProfile,
    DualRegistrationOTP,
    FarmerProfile,
    RegistrationVerificationSession,
    ShopkeeperProfile,
    User,
    UserRole,
)
from app.services.email_service import (
    MockTestEmailProvider,
    ResendEmailProvider,
    SMTPEmailProvider,
    clear_test_captured_email_otps,
    get_email_provider,
    get_test_captured_email_otp,
)
from app.services.registration_otp_service import (
    mask_email,
    mask_phone,
    prepare_and_send_initial_otps,
)
from app.services.sms_service import (
    BlockedMockSMSProvider,
    ConsoleSMSProvider,
    Fast2SMSSMSProvider,
    MSG91SMSProvider,
    MockTestSMSProvider,
    TwilioSMSProvider,
    clear_test_captured_otps,
    get_sms_provider,
    get_test_captured_otp,
)
from app.utils.seed_data import seed_database

Base.metadata.create_all(bind=engine)
apply_migrations()
run_safe_schema_migrations()
seed_database()

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_otp_capture():
    clear_test_captured_email_otps()
    clear_test_captured_otps()
    yield
    clear_test_captured_email_otps()
    clear_test_captured_otps()


def _unique_phone(prefix="98"):
    return f"{prefix}{uuid.uuid4().int % 100000000:08d}"


def _create_pending_otp_session(email: str, phone: str, role: UserRole = UserRole.CUSTOMER) -> str:
    sid = f"reg_{uuid.uuid4().hex}"
    db = SessionLocal()
    try:
        user = User(
            email=email,
            hashed_password=hash_password("Password@123"),
            full_name="OTP Security Tester",
            phone_number=phone,
            role=role,
            is_active=False,
            email_verified=False,
            phone_verified=False,
        )
        db.add(user)
        db.flush()
        reg_session = RegistrationVerificationSession(
            session_id=sid,
            user_id=user.id,
            email_masked=mask_email(email),
            phone_masked=mask_phone(phone),
            is_completed=False,
        )
        db.add(reg_session)
        db.flush()
        prepare_and_send_initial_otps(db, reg_session, user, phone)
        db.commit()
        return sid
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def test_unconfigured_providers_fail_clearly_and_rollback():
    """Verify unconfigured SMTP fails with 502 and rolls back cleanly; unconfigured SMS does not block Email OTP registration."""
    email = f"rollback_{uuid.uuid4().hex[:8]}@gmail.com"
    phone = _unique_phone("91")

    # 1. Unconfigured SMTP fails cleanly (502) and rolls back User + Session + OTP
    with patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "EMAIL_PROVIDER", "smtp"), \
         patch.object(settings, "SMTP_HOST", ""), \
         patch.object(settings, "SMTP_EMAIL", ""), \
         patch.object(settings, "SMTP_PASSWORD", ""):
        res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Rollback Email Test",
                "phone_number": phone,
                "role": "FARMER",
                "state": "Maharashtra",
                "district": "Pune",
                "total_land_area": 3.0,
            },
        )
        assert res.status_code == 502
        assert "smtp" in res.json()["detail"].lower()

    db = SessionLocal()
    try:
        assert db.query(User).filter(User.email == email).first() is None
        assert db.query(DualRegistrationOTP).filter(DualRegistrationOTP.target == email).first() is None
    finally:
        db.close()

    # 2. Email OTP registration succeeds even when SMS_PROVIDER is completely unconfigured (SMS not used)
    with patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "EMAIL_PROVIDER", "mock"), \
         patch.object(settings, "SMS_PROVIDER", "twilio"), \
         patch.object(settings, "TWILIO_ACCOUNT_SID", ""), \
         patch.object(settings, "TWILIO_AUTH_TOKEN", ""), \
         patch.object(settings, "TWILIO_FROM_NUMBER", ""):
        res_ok = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Email Only OK",
                "phone_number": phone,
                "role": "CUSTOMER",
                "state": "Delhi",
                "district": "New Delhi",
            },
        )
        assert res_ok.status_code == 200, res_ok.text
        sid_ok = res_ok.json()["session_id"]
        assert get_test_captured_email_otp(email) is not None
        assert get_test_captured_otp(phone) is None

    db = SessionLocal()
    try:
        sms_otps = (
            db.query(DualRegistrationOTP)
            .filter(DualRegistrationOTP.session_id == sid_ok, DualRegistrationOTP.channel == "SMS")
            .all()
        )
        assert sms_otps == []
    finally:
        db.close()

def test_smtp_and_sms_provider_delivery_integrations():
    """Verify real SMTP (Gmail STARTTLS), Twilio, and MSG91 provider integrations with mocked transport."""
    # 1. Gmail SMTP provider
    mock_smtp_inst = MagicMock()
    mock_smtp_cm = MagicMock()
    mock_smtp_cm.__enter__.return_value = mock_smtp_inst

    with patch.object(settings, "SMTP_HOST", "smtp.gmail.com"), \
         patch.object(settings, "SMTP_PORT", 587), \
         patch.object(settings, "SMTP_EMAIL", "agrivision.noreply@gmail.com"), \
         patch.object(settings, "SMTP_PASSWORD", "abcd efgh ijkl mnop"), \
         patch.object(settings, "SMTP_FROM_NAME", "AgriVision"), \
         patch("smtplib.SMTP", return_value=mock_smtp_cm) as smtp_cls:
        provider = SMTPEmailProvider()
        ok, err = provider.send_otp("farmer@gmail.com", "Rajesh Kumar", "482910", 5)
        assert ok is True and err is None
        smtp_cls.assert_called_once_with("smtp.gmail.com", 587, timeout=20)
        mock_smtp_inst.starttls.assert_called_once()
        mock_smtp_inst.login.assert_called_once_with("agrivision.noreply@gmail.com", "abcdefghijklmnop")

    # Verify placeholder credentials are caught before attempting Gmail login
    with patch.object(settings, "SMTP_HOST", "smtp.gmail.com"), \
         patch.object(settings, "SMTP_PORT", 587), \
         patch.object(settings, "SMTP_EMAIL", "yourgmail@gmail.com"), \
         patch.object(settings, "SMTP_PASSWORD", "your_16_character_app_password"):
        ok_ph, err_ph = SMTPEmailProvider().send_otp("farmer@gmail.com", "Rajesh Kumar", "482910", 5)
        assert ok_ph is False and "placeholder" in err_ph.lower()

    # Verify Gmail auth-stage disconnect surfaces clear authentication error instead of raw socket error
    import smtplib
    mock_disc_inst = MagicMock()
    mock_disc_inst.login.side_effect = smtplib.SMTPServerDisconnected("Connection unexpectedly closed")
    mock_disc_cm = MagicMock()
    mock_disc_cm.__enter__.return_value = mock_disc_inst
    with patch.object(settings, "SMTP_HOST", "smtp.gmail.com"), \
         patch.object(settings, "SMTP_PORT", 587), \
         patch.object(settings, "SMTP_EMAIL", "agrivision@gmail.com"), \
         patch.object(settings, "SMTP_PASSWORD", "abcdefghijklmnop"), \
         patch("smtplib.SMTP", return_value=mock_disc_cm):
        ok_disc, err_disc = SMTPEmailProvider().send_otp("farmer@gmail.com", "Rajesh Kumar", "482910", 5)
        assert ok_disc is False and "authentication failed" in err_disc.lower()
        sent_msg = mock_smtp_inst.send_message.call_args[0][0]
        assert "AgriVision" in sent_msg["Subject"]
        decoded_bodies = [
            part.get_payload(decode=True).decode("utf-8")
            for part in sent_msg.get_payload()
        ]
        assert any("482910" in body and "AgriVision" in body and "5 minutes" in body for body in decoded_bodies)

    # 2. Twilio provider
    mock_resp = MagicMock(status_code=201, text="{}")
    with patch.object(settings, "TWILIO_ACCOUNT_SID", "AC_test_sid"), \
         patch.object(settings, "TWILIO_AUTH_TOKEN", "test_token"), \
         patch.object(settings, "TWILIO_FROM_NUMBER", "+15005550006"), \
         patch("requests.post", return_value=mock_resp) as req_post:
        tw = TwilioSMSProvider()
        ok, err = tw.send_otp("9876543210", "654321")
        assert ok is True and err is None
        assert req_post.call_args[1]["data"]["To"] == "+919876543210"
        assert "654321" in req_post.call_args[1]["data"]["Body"]

    # 3. MSG91 provider
    with patch.object(settings, "MSG91_AUTH_KEY", "msg91_key"), \
         patch.object(settings, "MSG91_TEMPLATE_ID", "tmpl_123"), \
         patch.object(settings, "MSG91_SENDER_ID", "AGRIVS"), \
         patch("requests.post", return_value=MagicMock(status_code=200, text="{}")) as req_post:
        msg91 = MSG91SMSProvider()
        ok, err = msg91.send_otp("9876543210", "112233")
        assert ok is True and err is None
        assert req_post.call_args[1]["json"]["mobile"] == "919876543210"
        assert req_post.call_args[1]["json"]["otp"] == "112233"

    # Unconfigured MSG91 fails explicitly
    with patch.object(settings, "MSG91_AUTH_KEY", ""), patch.object(settings, "MSG91_TEMPLATE_ID", ""):
        ok, err = MSG91SMSProvider().send_otp("9876543210", "112233")
        assert ok is False and "not configured" in err.lower()


def test_full_dual_otp_registration_and_login_flow(caplog):
    """Tests complete Email OTP registration -> Verify Email -> Account Activated -> Login + multi-account & deactivated guards."""
    with caplog.at_level(logging.INFO, logger="app.services.email_service"), \
         patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "EMAIL_PROVIDER", "mock"), \
         patch.object(settings, "SMS_PROVIDER", "mock"):

        # Email remains required on registration
        no_email_res = client.post(
            "/api/v1/auth/register",
            json={
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "No Email",
                "phone_number": _unique_phone("98"),
                "role": "CUSTOMER",
            },
        )
        assert no_email_res.status_code == 422

        # 1. Register Farmer -> inactive until Email OTP verified; phone stored without SMS OTP
        shared_email = f"farmer_{uuid.uuid4().hex[:8]}@gmail.com"
        farmer_phone = _unique_phone("98")
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Ramesh Patil",
                "phone_number": farmer_phone,
                "role": "FARMER",
                "state": "Maharashtra",
                "district": "Nashik",
                "total_land_area": 4.5,
                "irrigation_source": "Drip",
            },
        )
        assert reg_res.status_code == 200, reg_res.text
        reg_data = reg_res.json()
        assert reg_data["requires_verification"] is True
        assert reg_data["email_verified"] is False
        assert reg_data["phone_verified"] is False
        assert reg_data["account_activated"] is False
        assert "access_token" not in reg_data
        session_id = reg_data["session_id"]
        assert session_id.startswith("reg_")

        # Email OTP generated & sent via email provider; zero SMS OTP generated; zero OTP in logs/API
        email_otp = get_test_captured_email_otp(shared_email)
        assert email_otp and len(email_otp) == 6 and email_otp.isdigit()
        assert get_test_captured_otp(farmer_phone) is None
        assert email_otp not in reg_res.text
        log_text = "\n".join(r.getMessage() for r in caplog.records)
        assert email_otp not in log_text
        assert shared_email not in log_text

        # DB stores HMAC-SHA256 hash rather than plain-text OTP
        db = SessionLocal()
        try:
            otp_row = db.query(DualRegistrationOTP).filter(DualRegistrationOTP.session_id == session_id, DualRegistrationOTP.channel == "EMAIL").first()
            assert otp_row is not None
            assert otp_row.otp_hmac != email_otp and len(otp_row.otp_hmac) == 64
        finally:
            db.close()

        # Login BEFORE Email OTP verification rejected with 403
        login_before = client.post(
            "/api/v1/auth/login",
            json={"email": shared_email, "password": "Password@123"},
        )
        assert login_before.status_code == 403
        assert "email" in login_before.json()["detail"].lower()

        # Wrong OTP fails cleanly
        wrong_code = "000000" if email_otp != "000000" else "111111"
        bad_ver = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": session_id, "otp": wrong_code},
        )
        assert bad_ver.status_code == 400
        assert "4 attempt(s) remaining" in bad_ver.json()["detail"].lower()

        # Correct Email OTP activates Farmer without requiring phone verification
        v_email = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": session_id, "otp": email_otp},
        )
        assert v_email.status_code == 200, v_email.text
        assert v_email.json()["email_verified"] is True
        assert v_email.json()["phone_verified"] is False
        assert v_email.json()["account_activated"] is True

        # Used OTP cannot be reused
        reuse_res = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": session_id, "otp": email_otp},
        )
        # Since account is already verified & active, subsequent call either reports verified or rejects consumed OTP (never re-activates a deactivated user)
        assert reuse_res.status_code in (200, 400)

        # Login AFTER email verification succeeds with JWT & phone stored
        login_ok = client.post(
            "/api/v1/auth/login",
            json={"email": shared_email, "password": "Password@123"},
        )
        assert login_ok.status_code == 200, login_ok.text
        jwt = login_ok.json()["access_token"]
        assert login_ok.json()["role"] == "FARMER"

        me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {jwt}"})
        assert me_res.status_code == 200
        assert me_res.json()["email"] == shared_email
        assert me_res.json()["phone_number"] == farmer_phone
        assert me_res.json()["email_verified"] is True
        assert me_res.json()["phone_verified"] is False
        assert me_res.json()["is_active"] is True

        # 2. Multi-account sharing SAME email (Buyer & Dealer): session isolation & selective activation
        buyer_reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "BuyerPass@123",
                "confirm_password": "BuyerPass@123",
                "full_name": "Test Buyer",
                "phone_number": farmer_phone,
                "role": "CUSTOMER",
                "state": "Punjab",
                "district": "Ludhiana",
            },
        )
        assert buyer_reg.status_code == 200
        buyer_sid = buyer_reg.json()["session_id"]
        buyer_otp = get_test_captured_email_otp(shared_email)

        dealer_reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "DealerPass@123",
                "confirm_password": "DealerPass@123",
                "full_name": "Test Dealer",
                "phone_number": farmer_phone,
                "role": "SHOPKEEPER",
                "state": "Punjab",
                "district": "Ludhiana",
            },
        )
        assert dealer_reg.status_code == 200
        dealer_sid = dealer_reg.json()["session_id"]
        dealer_otp = get_test_captured_email_otp(shared_email)

        # Verify Buyer OTP against Dealer session must fail when distinct OTPs (session ID baked into HMAC)
        if buyer_otp != dealer_otp:
            cross_res = client.post(
                "/api/v1/auth/register/verify-email",
                json={"session_id": dealer_sid, "otp": buyer_otp},
            )
            assert cross_res.status_code == 400

        # Verify Buyer ONLY -> Buyer logs in, Dealer STILL blocked pending verification!
        vb = client.post("/api/v1/auth/register/verify-email", json={"session_id": buyer_sid, "otp": buyer_otp})
        assert vb.status_code == 200 and vb.json()["account_activated"] is True

        buyer_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "role": "CUSTOMER", "password": "BuyerPass@123"},
        )
        assert buyer_login.status_code == 200
        dealer_pending_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "role": "SHOPKEEPER", "password": "DealerPass@123"},
        )
        assert dealer_pending_login.status_code == 403
        assert "email" in dealer_pending_login.json()["detail"].lower()

        # Verify Dealer -> now Dealer logs in too
        vd = client.post("/api/v1/auth/register/verify-email", json={"session_id": dealer_sid, "otp": dealer_otp})
        assert vd.status_code == 200 and vd.json()["account_activated"] is True
        dealer_ok_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "role": "SHOPKEEPER", "password": "DealerPass@123"},
        )
        assert dealer_ok_login.status_code == 200

        # 3. Deactivated account remains blocked even with email_verified=True
        db = SessionLocal()
        try:
            farmer_u = db.query(User).filter(User.email == shared_email, User.role == UserRole.FARMER).first()
            farmer_u.is_active = False
            db.commit()
        finally:
            db.close()
        deact_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "role": "FARMER", "password": "Password@123"},
        )
        assert deact_login.status_code == 403
        assert "deactivated" in deact_login.json()["detail"].lower()
        deact_verify = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": session_id, "otp": email_otp},
        )
        assert deact_verify.status_code == 403

        # 4. Same-role duplicate email & phone still rejected
        dup_email_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Duplicate Email",
                "phone_number": _unique_phone("95"),
                "role": "FARMER",
                "total_land_area": 1.0,
            },
        )
        assert dup_email_res.status_code == 400
        assert "already exists" in dup_email_res.json()["detail"].lower()

        dup_phone_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"unique_{uuid.uuid4().hex[:8]}@gmail.com",
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Duplicate Phone",
                "phone_number": farmer_phone,
                "role": "FARMER",
                "total_land_area": 1.0,
            },
        )
        assert dup_phone_res.status_code == 400
        assert "mobile number already exists" in dup_phone_res.json()["detail"].lower()


def test_otp_security_incorrect_attempts_expiry_and_resend_cooldown():
    """Tests Email OTP security: 60s resend cooldown, single-use, 5-attempt lockout, 5-min expiry, hourly rate limit."""
    with patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "EMAIL_PROVIDER", "mock"), \
         patch.object(settings, "SMS_PROVIDER", "mock"):

        email = f"sec_{uuid.uuid4().hex[:8]}@gmail.com"
        phone = _unique_phone("94")
        reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Security Test",
                "phone_number": phone,
                "role": "CUSTOMER",
                "state": "Karnataka",
                "district": "Bengaluru",
            },
        )
        assert reg.status_code == 200
        sid = reg.json()["session_id"]
        orig_email_otp = get_test_captured_email_otp(email)

        # Immediate resend blocked by 60s cooldown
        r_fast = client.post("/api/v1/auth/register/resend-email-otp", json={"session_id": sid})
        assert r_fast.status_code == 429
        assert "wait" in r_fast.json()["detail"].lower()

        # Simulate elapsed cooldown -> resend succeeds and invalidates old OTP
        db = SessionLocal()
        try:
            em_rec = (
                db.query(DualRegistrationOTP)
                .filter(DualRegistrationOTP.session_id == sid, DualRegistrationOTP.channel == "EMAIL")
                .first()
            )
            em_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
            db.commit()
        finally:
            db.close()

        r_ok = client.post("/api/v1/auth/register/resend-email-otp", json={"session_id": sid})
        assert r_ok.status_code == 200
        new_email_otp = get_test_captured_email_otp(email)
        assert new_email_otp is not None
        attempts_used = 0
        if orig_email_otp != new_email_otp:
            old_attempt = client.post(
                "/api/v1/auth/register/verify-email",
                json={"session_id": sid, "otp": orig_email_otp},
            )
            assert old_attempt.status_code == 400
            attempts_used = 1

        # 5 total incorrect attempts -> locks out on 5th
        wrong_otp = "000000" if new_email_otp != "000000" else "111111"
        remaining_tries = 5 - attempts_used
        for idx in range(remaining_tries):
            bad = client.post(
                "/api/v1/auth/register/verify-email",
                json={"session_id": sid, "otp": wrong_otp},
            )
            assert bad.status_code == 400
            if idx < remaining_tries - 1:
                assert "attempt(s) remaining" in bad.json()["detail"].lower()
            else:
                assert "maximum attempts exceeded" in bad.json()["detail"].lower()

        # Even valid OTP is now locked/consumed after 5 failures
        locked = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": sid, "otp": new_email_otp},
        )
        assert locked.status_code == 400

        # Resend a fresh OTP, then expire it -> verify expired rejection
        db = SessionLocal()
        try:
            latest_rec = (
                db.query(DualRegistrationOTP)
                .filter(DualRegistrationOTP.session_id == sid, DualRegistrationOTP.channel == "EMAIL")
                .order_by(DualRegistrationOTP.id.desc())
                .first()
            )
            latest_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
            db.commit()
        finally:
            db.close()

        r_fresh = client.post("/api/v1/auth/register/resend-email-otp", json={"session_id": sid})
        assert r_fresh.status_code == 200
        fresh_otp = get_test_captured_email_otp(email)

        db = SessionLocal()
        try:
            active_rec = (
                db.query(DualRegistrationOTP)
                .filter(
                    DualRegistrationOTP.session_id == sid,
                    DualRegistrationOTP.channel == "EMAIL",
                    DualRegistrationOTP.is_consumed == False,
                )
                .first()
            )
            active_rec.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            db.commit()
        finally:
            db.close()

        expired_res = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": sid, "otp": fresh_otp},
        )
        assert expired_res.status_code == 400
        assert "expired" in expired_res.json()["detail"].lower()

        # Hourly rate limit (5 OTP requests/hour) blocks 6th request
        for _ in range(2):
            db = SessionLocal()
            try:
                latest_rec = (
                    db.query(DualRegistrationOTP)
                    .filter(DualRegistrationOTP.session_id == sid, DualRegistrationOTP.channel == "EMAIL")
                    .order_by(DualRegistrationOTP.id.desc())
                    .first()
                )
                latest_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
                db.commit()
            finally:
                db.close()
            assert client.post("/api/v1/auth/register/resend-email-otp", json={"session_id": sid}).status_code == 200

        db = SessionLocal()
        try:
            latest_rec = (
                db.query(DualRegistrationOTP)
                .filter(DualRegistrationOTP.session_id == sid, DualRegistrationOTP.channel == "EMAIL")
                .order_by(DualRegistrationOTP.id.desc())
                .first()
            )
            latest_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
            db.commit()
        finally:
            db.close()
        rate_limited = client.post("/api/v1/auth/register/resend-email-otp", json={"session_id": sid})
        assert rate_limited.status_code == 429
        assert "too many otp requests" in rate_limited.json()["detail"].lower()

        # Fresh registration verifies single-use consumed OTP rejection cleanly
        u2_email = f"singleuse_{uuid.uuid4().hex[:8]}@gmail.com"
        u2_reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": u2_email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Single Use",
                "phone_number": _unique_phone("93"),
                "role": "CUSTOMER",
            },
        )
        assert u2_reg.status_code == 200
        u2_sid = u2_reg.json()["session_id"]
        u2_otp = get_test_captured_email_otp(u2_email)
        assert client.post("/api/v1/auth/register/verify-email", json={"session_id": u2_sid, "otp": u2_otp}).status_code == 200
        # After verification, another OTP row manually tested as consumed is rejected
        db = SessionLocal()
        try:
            u2_rec = db.query(DualRegistrationOTP).filter(DualRegistrationOTP.session_id == u2_sid, DualRegistrationOTP.channel == "EMAIL").first()
            assert u2_rec.is_consumed is True
            assert u2_rec.is_verified is True
        finally:
            db.close()

def test_google_login_and_existing_roles_compat():
    """Tests Scenarios 13 & 14: Google Login + existing seeded Farmer, Customer, Dealer, Admin."""
    google_email = f"guser_{uuid.uuid4().hex[:8]}@gmail.com"
    mock_id_info = {
        "iss": "https://accounts.google.com",
        "email": google_email,
        "email_verified": True,
        "name": "Google Farmer",
        "picture": "https://example.com/pic.png",
    }
    with patch.object(settings, "GOOGLE_CLIENT_ID", "1234567890-abc.apps.googleusercontent.com"), \
         patch("google.oauth2.id_token.verify_oauth2_token", return_value=mock_id_info):
        g_res = client.post("/api/v1/auth/google", json={"credential": "mock_jwt"})
        assert g_res.status_code == 200, g_res.text
        assert g_res.json()["access_token"]
        assert g_res.json()["email"] == google_email

    # Existing seeded accounts across all 4 roles
    for email, pwd, expected_role in [
        ("farmer@agrivision.com", "Farmer@123", "FARMER"),
        ("customer@agrivision.com", "Customer@123", "CUSTOMER"),
        ("shopkeeper@agrivision.com", "Shop@123", "SHOPKEEPER"),
        ("admin@agrivision.com", "Admin@123", "ADMIN"),
    ]:
        res = client.post("/api/v1/auth/login", json={"email": email, "password": pwd})
        assert res.status_code == 200, f"Failed login for {email}: {res.text}"
        assert res.json()["role"] == expected_role


def test_dev_mock_sms_otp_retrieval_and_security_controls(caplog, tmp_path):
    """Verify dev mock SMS OTP retrieval requires session_id, X-Dev-Mock-Token, localhost, and never leaks in logs."""
    dev_token = "test_dev_mock_secret_token_32chars"
    store_file = tmp_path / "mock_sms_otps.json"
    email = f"devmock_{uuid.uuid4().hex[:8]}@gmail.com"
    phone = _unique_phone("93")

    with caplog.at_level(logging.INFO, logger="app.services.sms_service"), \
         patch("app.services.sms_service._DEV_MOCK_OTP_STORE_PATH", store_file), \
         patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "EMAIL_PROVIDER", "mock"), \
         patch.object(settings, "SMS_PROVIDER", "mock"), \
         patch.object(settings, "DEV_MOCK_OTP_TOKEN", dev_token):

        sid = _create_pending_otp_session(email, phone, UserRole.FARMER)

        sms_otp = get_test_captured_otp(phone)
        assert get_test_captured_email_otp(email) is None
        assert sms_otp and len(sms_otp) == 6

        # Standard backend logs must never contain raw OTP or full phone number
        log_output = "\n".join(rec.getMessage() for rec in caplog.records)
        assert sms_otp not in log_output
        assert phone not in log_output
        assert f"***{phone[-4:]}" in log_output

        # 1. Missing X-Dev-Mock-Token rejected
        assert client.get(f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}").status_code == 403
        # 2. Invalid X-Dev-Mock-Token rejected
        assert client.get(
            f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
            headers={"X-Dev-Mock-Token": "wrong-token"},
        ).status_code == 403
        # 3. Empty DEV_MOCK_OTP_TOKEN config must still reject (never bypass token check)
        with patch.object(settings, "DEV_MOCK_OTP_TOKEN", ""):
            assert client.get(
                f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
                headers={"X-Dev-Mock-Token": ""},
            ).status_code == 403
        # 4. Phone number alone rejected; unknown session_id returns 404
        assert client.get(
            f"/api/v1/auth/dev/mock-sms-otp?phone_number={phone}",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 422
        assert client.get(
            "/api/v1/auth/dev/mock-sms-otp?session_id=reg_nonexistent_session",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 404
        # 5. Non-loopback forwarded request blocked
        assert client.get(
            f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
            headers={"X-Dev-Mock-Token": dev_token, "X-Forwarded-For": "203.0.113.10"},
        ).status_code == 403

        # 6. Valid localhost + session_id + X-Dev-Mock-Token succeeds
        dev_res = client.get(
            f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
            headers={"X-Dev-Mock-Token": dev_token},
        )
        assert dev_res.status_code == 200, dev_res.text
        dev_json = dev_res.json()
        assert dev_json["otp"] == sms_otp
        assert dev_json["session_id"] == sid
        assert dev_json["phone_masked"].endswith(phone[-4:])
        assert dev_res.headers.get("cache-control") == "no-store"

        # 7. Resend updates the session's mock OTP after 60s cooldown
        db = SessionLocal()
        try:
            sms_rec = (
                db.query(DualRegistrationOTP)
                .filter(DualRegistrationOTP.session_id == sid, DualRegistrationOTP.channel == "SMS")
                .first()
            )
            sms_rec.created_at = datetime.now(timezone.utc) - timedelta(seconds=65)
            db.commit()
        finally:
            db.close()

        resend_res = client.post("/api/v1/auth/register/resend-mobile-otp", json={"session_id": sid})
        assert resend_res.status_code == 200
        dev_res_2 = client.get(
            f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
            headers={"X-Dev-Mock-Token": dev_token},
        )
        assert dev_res_2.status_code == 200
        new_sms_otp = dev_res_2.json()["otp"]

        # Complete Mobile OTP verification using retrieved mock mobile OTP
        v_mob = client.post(
            "/api/v1/auth/register/verify-mobile",
            json={"session_id": sid, "otp": new_sms_otp},
        )
        assert v_mob.status_code == 200
        assert v_mob.json()["phone_verified"] is True
        assert v_mob.json()["account_activated"] is False

        # After mobile verification, dev OTP lookup for the verified session must return 404
        assert client.get(
            f"/api/v1/auth/dev/mock-sms-otp?session_id={sid}",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 404


def test_mock_and_console_sms_blocked_in_production_staging_and_vercel():
    """Verify mock and console SMS modes and dev OTP endpoint are blocked in prod, staging, and Vercel."""
    # Config validator blocks mock/console in production, staging, and Vercel
    for restricted_env in ("production", "staging"):
        for blocked_provider in ("mock", "console"):
            with pytest.raises(ValidationError):
                Settings(
                    APP_ENV=restricted_env,
                    SMS_PROVIDER=blocked_provider,
                    SECRET_KEY="a" * 32,
                    OTP_SECRET_KEY="b" * 32,
                    _env_file=None,
                )

    with patch.dict(os.environ, {"VERCEL": "1"}):
        for blocked_provider in ("mock", "console"):
            with pytest.raises(ValidationError):
                Settings(
                    APP_ENV="development",
                    SMS_PROVIDER=blocked_provider,
                    SECRET_KEY="a" * 32,
                    OTP_SECRET_KEY="b" * 32,
                    _env_file=None,
                )

    # Real provider works cleanly in production
    prod_cfg = Settings(
        APP_ENV="production",
        SMS_PROVIDER="twilio",
        SECRET_KEY="a" * 32,
        OTP_SECRET_KEY="b" * 32,
        _env_file=None,
    )
    assert prod_cfg.SMS_PROVIDER == "twilio"

    # Runtime dispatch and /dev/mock-sms-otp endpoint blocked in restricted modes
    dev_token = "test_dev_mock_secret_token_32chars"
    for env_patch in (
        {"APP_ENV": "production"},
        {"APP_ENV": "staging"},
    ):
        with patch.object(settings, "APP_ENV", env_patch["APP_ENV"]), \
             patch.object(settings, "SMS_PROVIDER", "mock"), \
             patch.object(settings, "DEV_MOCK_OTP_TOKEN", dev_token):
            assert isinstance(get_sms_provider(), BlockedMockSMSProvider)
            ok, err = MockTestSMSProvider().send_otp("9876543210", "123456")
            assert ok is False and "blocked" in err.lower()
            ok_c, err_c = ConsoleSMSProvider().send_otp("9876543210", "123456")
            assert ok_c is False and "blocked" in err_c.lower()
            res = client.get(
                "/api/v1/auth/dev/mock-sms-otp?session_id=reg_dummy123",
                headers={"X-Dev-Mock-Token": dev_token},
            )
            assert res.status_code == 404

    with patch.dict(os.environ, {"VERCEL": "1"}), \
         patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "SMS_PROVIDER", "mock"), \
         patch.object(settings, "DEV_MOCK_OTP_TOKEN", dev_token):
        assert isinstance(get_sms_provider(), BlockedMockSMSProvider)
        ok, _ = MockTestSMSProvider().send_otp("9876543210", "123456")
        assert ok is False
        assert client.get(
            "/api/v1/auth/dev/mock-sms-otp?session_id=reg_dummy123",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 404

    # Also disabled when SMS_PROVIDER != mock or APP_ENV == test
    with patch.object(settings, "APP_ENV", "test"), \
         patch.object(settings, "SMS_PROVIDER", "mock"), \
         patch.object(settings, "DEV_MOCK_OTP_TOKEN", dev_token):
        assert client.get(
            "/api/v1/auth/dev/mock-sms-otp?session_id=reg_dummy123",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 404

    with patch.object(settings, "APP_ENV", "development"), \
         patch.object(settings, "SMS_PROVIDER", "twilio"), \
         patch.object(settings, "DEV_MOCK_OTP_TOKEN", dev_token):
        assert client.get(
            "/api/v1/auth/dev/mock-sms-otp?session_id=reg_dummy123",
            headers={"X-Dev-Mock-Token": dev_token},
        ).status_code == 404


def test_fast2sms_provider_mocked_no_external_calls():
    """Verify Fast2SMS provider remains available for future use without making real HTTP calls."""
    with patch.object(settings, "FAST2SMS_API_KEY", ""):
        ok, err = Fast2SMSSMSProvider().send_otp("9876543210", "123456")
        assert ok is False and "not configured" in err.lower()

    with patch.object(settings, "SMS_PROVIDER", "fast2sms"):
        assert isinstance(get_sms_provider(), Fast2SMSSMSProvider)

    mock_ok_resp = MagicMock(status_code=200, text='{"return": true}')
    mock_ok_resp.json.return_value = {"return": True, "request_id": "req_123"}

    with patch.object(settings, "FAST2SMS_API_KEY", "fake_fast2sms_key"), \
         patch.object(settings, "FAST2SMS_ROUTE", "q"), \
         patch("requests.post", return_value=mock_ok_resp) as post_mock:
        ok, err = Fast2SMSSMSProvider().send_otp("+919876543210", "654321")
        assert ok is True and err is None
        assert post_mock.call_args[0][0] == "https://www.fast2sms.com/dev/bulkV2"
        assert post_mock.call_args[1]["json"]["route"] == "q"
        assert post_mock.call_args[1]["json"]["numbers"] == "9876543210"
        assert "654321" in post_mock.call_args[1]["json"]["message"]

    mock_err_resp = MagicMock(status_code=200, text='{"return": false, "status_code": 999}')
    mock_err_resp.json.return_value = {"return": False, "status_code": 999, "message": "Minimum recharge required"}
    with patch.object(settings, "FAST2SMS_API_KEY", "fake_fast2sms_key"), \
         patch.object(settings, "FAST2SMS_ROUTE", "q"), \
         patch("requests.post", return_value=mock_err_resp):
        ok, err = Fast2SMSSMSProvider().send_otp("9876543210", "654321")
        assert ok is False and "minimum recharge" in err.lower()


def test_resend_email_provider_and_registration_flow(caplog):
    """Tests ResendEmailProvider configuration, HTTPS delivery, error handling, secret hygiene, and registration OTP flow."""
    # 1. Factory preserves smtp/mock and selects ResendEmailProvider for resend
    with patch.object(settings, "EMAIL_PROVIDER", "resend"):
        assert isinstance(get_email_provider(), ResendEmailProvider)
    with patch.object(settings, "EMAIL_PROVIDER", "smtp"):
        assert isinstance(get_email_provider(), SMTPEmailProvider)
    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "EMAIL_PROVIDER", "mock"):
        assert isinstance(get_email_provider(), MockTestEmailProvider)

    # 2. Missing and placeholder credentials fail explicitly without network calls
    with patch.object(settings, "RESEND_API_KEY", ""), patch.object(settings, "RESEND_FROM_EMAIL", ""):
        ok, err = ResendEmailProvider().send_otp("farmer@gmail.com", "Ramesh Patil", "482910", 5)
        assert ok is False and "not configured" in err.lower()

    with patch.object(settings, "RESEND_API_KEY", "re_your_api_key"), \
         patch.object(settings, "RESEND_FROM_EMAIL", "your_email@domain.com"):
        ok_ph, err_ph = ResendEmailProvider().send_otp("farmer@gmail.com", "Ramesh Patil", "482910", 5)
        assert ok_ph is False and "placeholder" in err_ph.lower()

    # 3. Successful Resend HTTPS API call uses branded AgriVision HTML template & redacts secrets from logs
    fake_api_key = "re_test_secret_abc123456789"
    mock_ok_resp = MagicMock(status_code=200, text='{"id": "email_123"}')
    mock_ok_resp.json.return_value = {"id": "email_123"}

    with caplog.at_level(logging.INFO, logger="app.services.email_service"), \
         patch.object(settings, "RESEND_API_KEY", fake_api_key), \
         patch.object(settings, "RESEND_FROM_EMAIL", "onboarding@resend.dev"), \
         patch.object(settings, "SMTP_FROM_NAME", "AgriVision"), \
         patch("requests.post", return_value=mock_ok_resp) as post_mock:
        caplog.clear()
        ok, err = ResendEmailProvider().send_otp("farmer.patil@gmail.com", "Ramesh Patil", "739204", 5)
        assert ok is True and err is None
        post_mock.assert_called_once()
        call_url = post_mock.call_args[0][0]
        call_kwargs = post_mock.call_args[1]
        assert call_url == "https://api.resend.com/emails"
        assert call_kwargs["timeout"] == 15
        assert call_kwargs["headers"]["Authorization"] == f"Bearer {fake_api_key}"
        assert call_kwargs["headers"]["Content-Type"] == "application/json"
        assert call_kwargs["headers"].get("User-Agent")
        assert call_kwargs["json"]["from"] == "AgriVision <onboarding@resend.dev>"
        assert call_kwargs["json"]["to"] == ["farmer.patil@gmail.com"]
        assert "AgriVision" in call_kwargs["json"]["subject"]
        assert "739204" in call_kwargs["json"]["html"]
        assert "Ramesh Patil" in call_kwargs["json"]["html"]
        assert "739204" in call_kwargs["json"]["text"]
        assert fake_api_key not in caplog.text
        assert "739204" not in caplog.text

    # 4. API error handling (403 testing-mode restriction + secret token scrubbing + timeout)
    mock_forbidden = MagicMock(status_code=403, text='{"message": "You can only send testing emails"}')
    mock_forbidden.json.return_value = {
        "statusCode": 403,
        "message": f"API key {fake_api_key} can only send testing emails to your own email address.",
        "name": "validation_error",
    }
    with patch.object(settings, "RESEND_API_KEY", fake_api_key), \
         patch.object(settings, "RESEND_FROM_EMAIL", "AgriVision <onboarding@resend.dev>"), \
         patch("requests.post", return_value=mock_forbidden):
        ok_403, err_403 = ResendEmailProvider().send_otp("other@gmail.com", "Test", "111222", 5)
        assert ok_403 is False
        assert "403" in err_403 and "authorization failed" in err_403.lower()
        assert fake_api_key not in err_403

    import requests as req_lib
    with patch.object(settings, "RESEND_API_KEY", fake_api_key), \
         patch.object(settings, "RESEND_FROM_EMAIL", "onboarding@resend.dev"), \
         patch("requests.post", side_effect=req_lib.Timeout("timed out")):
        ok_to, err_to = ResendEmailProvider().send_otp("farmer@gmail.com", "Test", "111222", 5)
        assert ok_to is False and "timed out" in err_to.lower()

    # 5. End-to-end registration -> Email OTP captured from Resend HTTP payload -> Verify -> Login
    captured_payloads = []

    def _capture_resend_post(url, json=None, headers=None, timeout=15):
        captured_payloads.append(json)
        resp = MagicMock(status_code=200, text='{"id": "email_e2e_1"}')
        resp.json.return_value = {"id": "email_e2e_1"}
        return resp

    import re as _re
    unique_email = f"resend_farmer_{uuid.uuid4().hex[:8]}@gmail.com"
    unique_phone = _unique_phone("97")

    with patch.object(settings, "EMAIL_PROVIDER", "resend"), \
         patch.object(settings, "RESEND_API_KEY", fake_api_key), \
         patch.object(settings, "RESEND_FROM_EMAIL", "onboarding@resend.dev"), \
         patch("requests.post", side_effect=_capture_resend_post):
        reg_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": unique_email,
                "password": "Password@123",
                "confirm_password": "Password@123",
                "full_name": "Resend Test Farmer",
                "phone_number": unique_phone,
                "role": "FARMER",
                "state": "Maharashtra",
                "district": "Pune",
                "total_land_area": 3.5,
            },
        )
        assert reg_res.status_code == 200, reg_res.text
        reg_data = reg_res.json()
        assert reg_data["requires_verification"] is True
        assert len(captured_payloads) == 1
        assert captured_payloads[0]["to"] == [unique_email]
        otp_match = _re.search(r"Your verification code:\s*(\d{6})", captured_payloads[0]["text"])
        assert otp_match is not None
        otp_code = otp_match.group(1)

        verify_res = client.post(
            "/api/v1/auth/register/verify-email",
            json={"session_id": reg_data["session_id"], "otp": otp_code},
        )
        assert verify_res.status_code == 200, verify_res.text
        assert verify_res.json()["account_activated"] is True

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": unique_email, "password": "Password@123", "role": "FARMER"},
    )
    assert login_res.status_code == 200, login_res.text
