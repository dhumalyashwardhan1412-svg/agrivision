import pytest
import uuid
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from app.main import app
from app.database.session import SessionLocal
from app.models.user import User, PhoneOTPVerification
from app.services.email_service import (
    clear_test_captured_email_otps,
    get_test_captured_email_otp,
)
from app.services.sms_service import get_test_captured_otp, clear_test_captured_otps
from app.core.config import settings

client = TestClient(app)

@pytest.fixture(autouse=True)
def cleanup():
    clear_test_captured_otps()
    clear_test_captured_email_otps()
    yield
    clear_test_captured_otps()
    clear_test_captured_email_otps()

def test_send_otp_success():
    test_phone = "9812345678"
    # Ensure test phone is not in users
    db = SessionLocal()
    db.query(User).filter(User.phone_number == test_phone).delete()
    db.query(PhoneOTPVerification).filter(PhoneOTPVerification.phone_number == test_phone).delete()
    db.commit()
    db.close()

    res = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["success"] is True
    assert "request_id" in data
    assert data["request_id"].startswith("otp_req_")
    assert data["cooldown_seconds"] == 60
    assert data["expires_in_seconds"] == 300

    # Verify OTP was captured by test provider
    captured = get_test_captured_otp(test_phone)
    assert captured is not None
    assert len(captured) == 6
    assert captured.isdigit()

def test_send_otp_invalid_phone_format():
    invalid_phones = ["12345", "987654321", "5876543210", "abcdefghij", "+919876543210"]
    for ph in invalid_phones:
        res = client.post("/api/v1/auth/otp/send", json={"phone_number": ph})
        assert res.status_code == 422, f"Expected 422 for phone {ph}, got {res.status_code}"

def test_send_otp_duplicate_active_phone():
    test_phone = "9988776655"
    db = SessionLocal()
    # Ensure a user exists with this valid 10-digit phone number
    user = db.query(User).filter(User.phone_number == test_phone).first()
    if not user:
        user = User(
            email="existing_phone_user@test.com",
            hashed_password="hashed_pw_dummy",
            full_name="Existing User",
            phone_number=test_phone,
            is_active=True
        )
        db.add(user)
        db.commit()
    db.close()

    res = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res.status_code == 400
    assert "already exists" in res.json()["detail"].lower()


def test_send_otp_cooldown_rate_limit():
    test_phone = "9712345678"
    db = SessionLocal()
    db.query(User).filter(User.phone_number == test_phone).delete()
    db.query(PhoneOTPVerification).filter(PhoneOTPVerification.phone_number == test_phone).delete()
    db.commit()
    db.close()

    # First send succeeds
    res1 = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res1.status_code == 200

    # Immediate second send must trigger 429
    res2 = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res2.status_code == 429
    assert "wait" in res2.json()["detail"].lower()

def test_verify_otp_invalid_code():
    test_phone = "9612345678"
    db = SessionLocal()
    db.query(User).filter(User.phone_number == test_phone).delete()
    db.query(PhoneOTPVerification).filter(PhoneOTPVerification.phone_number == test_phone).delete()
    db.commit()
    db.close()

    # Send OTP
    res = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res.status_code == 200
    req_id = res.json()["request_id"]

    # Verify with incorrect OTP code
    res_verify = client.post("/api/v1/auth/otp/verify", json={
        "phone_number": test_phone,
        "request_id": req_id,
        "otp": "000000" if get_test_captured_otp(test_phone) != "000000" else "111111"
    })
    assert res_verify.status_code == 400
    assert "invalid otp" in res_verify.json()["detail"].lower()
    assert "attempt(s) remaining" in res_verify.json()["detail"].lower()

def test_verify_otp_lockout_after_max_attempts():
    test_phone = "9512345678"
    db = SessionLocal()
    db.query(User).filter(User.phone_number == test_phone).delete()
    db.query(PhoneOTPVerification).filter(PhoneOTPVerification.phone_number == test_phone).delete()
    db.commit()
    db.close()

    # Send OTP
    res = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res.status_code == 200
    req_id = res.json()["request_id"]

    # Fail 5 times
    for i in range(5):
        res_v = client.post("/api/v1/auth/otp/verify", json={
            "phone_number": test_phone,
            "request_id": req_id,
            "otp": f"00000{i}"
        })
        assert res_v.status_code == 400

    # 6th attempt should return maximum attempts exceeded / consumed
    res_v6 = client.post("/api/v1/auth/otp/verify", json={
        "phone_number": test_phone,
        "request_id": req_id,
        "otp": "123456"
    })
    assert res_v6.status_code == 400
    assert "expired" in res_v6.json()["detail"].lower() or "maximum" in res_v6.json()["detail"].lower()

def test_full_otp_and_registration_flow(monkeypatch):
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "mock")

    test_phone = f"94{uuid.uuid4().int % 100000000:08d}"
    test_email = f"otp_verified_farmer_{uuid.uuid4().hex[:8]}@test.com"

    db = SessionLocal()
    db.query(User).filter(User.phone_number == test_phone).delete()
    db.query(PhoneOTPVerification).filter(PhoneOTPVerification.phone_number == test_phone).delete()
    db.commit()
    db.close()

    # 1. Standalone Phone OTP send/verify endpoints continue working
    res_send = client.post("/api/v1/auth/otp/send", json={"phone_number": test_phone})
    assert res_send.status_code == 200, res_send.text
    req_id = res_send.json()["request_id"]
    captured_otp = get_test_captured_otp(test_phone)
    assert captured_otp is not None

    res_verify = client.post("/api/v1/auth/otp/verify", json={
        "phone_number": test_phone,
        "request_id": req_id,
        "otp": captured_otp
    })
    assert res_verify.status_code == 200, res_verify.text
    verify_data = res_verify.json()
    assert verify_data["success"] is True
    assert "verification_token" in verify_data
    token = verify_data["verification_token"]
    assert token.startswith("pvtk_")

    # 2. Register a new Farmer without phone_number or phone_verification_token
    res_reg = client.post("/api/v1/auth/register", json={
        "email": test_email,
        "password": "Password123!",
        "full_name": "Ramesh Patil",
        "role": "FARMER",
        "state": "Maharashtra",
        "district": "Pune",
        "total_land_area": 4.0,
    })
    assert res_reg.status_code == 200, res_reg.text
    reg_data = res_reg.json()
    assert reg_data["success"] is True
    assert reg_data["requires_verification"] is True
    assert reg_data["account_activated"] is False
    assert reg_data["phone_masked"] == ""

    # 3. Login is blocked before email verification
    blocked_login = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": "Password123!",
    })
    assert blocked_login.status_code == 403
    assert "email verification pending" in blocked_login.json()["detail"].lower()

    # 4. Retrieve captured mock email OTP and verify via /api/v1/auth/register/verify-email
    email_otp = get_test_captured_email_otp(test_email)
    assert email_otp is not None and len(email_otp) == 6

    res_verify_email = client.post("/api/v1/auth/register/verify-email", json={
        "session_id": reg_data["session_id"],
        "otp": email_otp,
    })
    assert res_verify_email.status_code == 200, res_verify_email.text
    email_verify_data = res_verify_email.json()
    assert email_verify_data["email_verified"] is True
    assert email_verify_data["account_activated"] is True

    # 5. Login succeeds after email verification without a phone number
    res_login = client.post("/api/v1/auth/login", json={
        "email": test_email,
        "password": "Password123!",
    })
    assert res_login.status_code == 200, res_login.text
    login_data = res_login.json()
    assert "access_token" in login_data
    assert login_data["email"] == test_email
    assert login_data["role"] == "FARMER"

    me_res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {login_data['access_token']}"},
    )
    assert me_res.status_code == 200, me_res.text
    assert me_res.json()["phone_number"] is None
