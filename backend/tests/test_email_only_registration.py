import os
import sys
import uuid
from unittest.mock import patch

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.database.database import Base, apply_migrations, engine
from app.database.migrations import run_safe_schema_migrations
from app.database.session import SessionLocal
from app.main import app
from app.models.user import DualRegistrationOTP, User
from app.services.email_service import (
    clear_test_captured_email_otps,
    get_test_captured_email_otp,
)
from app.services.registration_otp_service import CHANNEL_SMS, mask_phone
from app.utils.seed_data import seed_database

Base.metadata.create_all(bind=engine)
apply_migrations()
run_safe_schema_migrations()
seed_database()

client = TestClient(app)


def test_mask_phone_handles_missing_and_partial_numbers():
    assert mask_phone(None) == ""
    assert mask_phone("") == ""
    assert mask_phone("   ") == ""
    assert mask_phone("123") == "******"
    assert mask_phone("9876543210") == "******3210"


def test_email_only_registration_and_otp_activation_without_phone(monkeypatch):
    clear_test_captured_email_otps()
    monkeypatch.setattr(settings, "APP_ENV", "development")
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "mock")

    email_1 = f"emailonly1_{uuid.uuid4().hex[:8]}@gmail.com"
    email_2 = f"emailonly2_{uuid.uuid4().hex[:8]}@gmail.com"

    with patch(
        "app.services.registration_otp_service._dispatch_sms_otp",
        side_effect=AssertionError("SMS OTP must not be sent during registration"),
    ):
        res_1 = client.post(
            "/api/v1/auth/register",
            json={
                "email": email_1,
                "password": "Password@123",
                "full_name": "Email Only Farmer",
                "role": "FARMER",
                "state": "Maharashtra",
                "district": "Pune",
                "total_land_area": 3.5,
            },
        )
        assert res_1.status_code == 200, res_1.text
        data_1 = res_1.json()
        assert data_1["success"] is True
        assert data_1["requires_verification"] is True
        assert data_1["phone_masked"] == ""
        assert data_1["account_activated"] is False

        # Second Farmer account without phone_number must also NOT trigger duplicate phone error
        res_2 = client.post(
            "/api/v1/auth/register",
            json={
                "email": email_2,
                "password": "Password@123",
                "full_name": "Email Only Buyer",
                "role": "FARMER",
                "state": "Punjab",
                "district": "Ludhiana",
                "total_land_area": 2.0,
            },
        )
        assert res_2.status_code == 200, res_2.text

        # Providing a valid phone_number still enforces same-role duplicate phone checks
        email_3 = f"phone3_{uuid.uuid4().hex[:8]}@gmail.com"
        email_4 = f"phone4_{uuid.uuid4().hex[:8]}@gmail.com"
        shared_phone = f"99{uuid.uuid4().int % 100000000:08d}"
        res_3 = client.post(
            "/api/v1/auth/register",
            json={
                "email": email_3,
                "password": "Password@123",
                "full_name": "Phone Owner",
                "phone_number": shared_phone,
                "role": "CUSTOMER",
                "state": "Gujarat",
                "district": "Anand",
            },
        )
        assert res_3.status_code == 200, res_3.text

        dup_phone_res = client.post(
            "/api/v1/auth/register",
            json={
                "email": email_4,
                "password": "Password@123",
                "full_name": "Duplicate Phone",
                "phone_number": shared_phone,
                "role": "CUSTOMER",
                "state": "Gujarat",
                "district": "Surat",
            },
        )
        assert dup_phone_res.status_code == 400
        assert "mobile number already exists" in dup_phone_res.json()["detail"].lower()

    db = SessionLocal()
    try:
        user_1 = db.query(User).filter(User.email == email_1).first()
        user_2 = db.query(User).filter(User.email == email_2).first()
        assert user_1 is not None and user_1.phone_number is None
        assert user_2 is not None and user_2.phone_number is None
        assert user_1.is_active is False

        sms_records = (
            db.query(DualRegistrationOTP)
            .filter(
                DualRegistrationOTP.session_id == data_1["session_id"],
                DualRegistrationOTP.channel == CHANNEL_SMS,
            )
            .all()
        )
        assert sms_records == []
    finally:
        db.close()

    otp = get_test_captured_email_otp(email_1)
    assert otp is not None and len(otp) == 6

    verify_res = client.post(
        "/api/v1/auth/register/verify-email",
        json={"session_id": data_1["session_id"], "otp": otp},
    )
    assert verify_res.status_code == 200, verify_res.text
    verify_data = verify_res.json()
    assert verify_data["email_verified"] is True
    assert verify_data["account_activated"] is True

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email_1, "password": "Password@123"},
    )
    assert login_res.status_code == 200, login_res.text
    assert login_res.json()["email"] == email_1
