import os
import sys
import uuid
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import inspect, text
from sqlalchemy.exc import IntegrityError

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.database.database import Base, engine
from app.database.migrations import run_safe_schema_migrations
from app.database.session import SessionLocal
from app.main import app
from app.models.user import User, UserRole
from app.services.email_service import clear_test_captured_email_otps, get_test_captured_email_otp
from app.services.sms_service import clear_test_captured_otps, get_test_captured_otp
from app.utils.seed_data import seed_database

Base.metadata.create_all(bind=engine)
run_safe_schema_migrations()
seed_database()

client = TestClient(app)


@pytest.fixture(autouse=True)
def clean_sms_capture():
    clear_test_captured_email_otps()
    clear_test_captured_otps()
    yield
    clear_test_captured_email_otps()
    clear_test_captured_otps()


def _unique_phone(prefix="98"):
    return f"{prefix}{uuid.uuid4().int % 100000000:08d}"


def _register_and_verify_mobile(email: str, phone: str, role: str, password: str, full_name: str):
    payload = {
        "email": email,
        "password": password,
        "confirm_password": password,
        "full_name": full_name,
        "phone_number": phone,
        "role": role,
        "state": "Maharashtra",
        "district": "Pune",
    }
    if role == "FARMER":
        payload["total_land_area"] = 4.0
        payload["irrigation_source"] = "Drip"

    with patch.object(settings, "EMAIL_PROVIDER", "mock"):
        reg = client.post("/api/v1/auth/register", json=payload)
    assert reg.status_code == 200, f"Registration failed for {role}: {reg.text}"
    data = reg.json()
    assert data["requires_verification"] is True
    assert get_test_captured_otp(phone) is None
    sid = data["session_id"]
    otp = get_test_captured_email_otp(email)
    assert otp and len(otp) == 6
    ver = client.post("/api/v1/auth/register/verify-email", json={"session_id": sid, "otp": otp})
    assert ver.status_code == 200, f"Email verify failed for {role}: {ver.text}"
    assert ver.json()["account_activated"] is True
    assert ver.json()["email_verified"] is True
    return sid


def test_multi_account_registration_lookup_and_independent_auth():
    """Verify Farmer, Buyer, and Dealer can share email & mobile with independent passwords and isolated dashboards."""
    shared_email = f"multi_{uuid.uuid4().hex[:8]}@gmail.com"
    shared_phone = _unique_phone("98")

    role_passwords = {
        "FARMER": ("FarmerPass@111", "Multi User Farmer"),
        "CUSTOMER": ("BuyerPass@222", "Multi User Buyer"),
        "SHOPKEEPER": ("DealerPass@333", "Multi User Dealer"),
    }

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        # Unknown email discovery looks identical to single account (no PII or existence leak)
        unknown_lookup = client.post(
            "/api/v1/auth/login/accounts",
            json={"identifier": f"nonexistent_{uuid.uuid4().hex[:6]}@gmail.com"},
        )
        assert unknown_lookup.status_code == 200
        assert unknown_lookup.json() == {"multiple_accounts": False, "prompt": "", "roles": []}

        # 1. Register Farmer -> single account discovery still returns multiple_accounts=False
        _register_and_verify_mobile(shared_email, shared_phone, "FARMER", *role_passwords["FARMER"])
        single_lookup = client.post("/api/v1/auth/login/accounts", json={"identifier": shared_email})
        assert single_lookup.status_code == 200
        assert single_lookup.json() == {"multiple_accounts": False, "prompt": "", "roles": []}

        # Wait past rate/cooldown is not needed per new registration?Wait: hourly limit is 5, cooldown only checks per session!
        # 2. Register Buyer and Dealer using the exact SAME email & mobile
        _register_and_verify_mobile(shared_email, shared_phone, "CUSTOMER", *role_passwords["CUSTOMER"])
        _register_and_verify_mobile(shared_email, shared_phone, "SHOPKEEPER", *role_passwords["SHOPKEEPER"])

        # 3. Duplicate same-role registration blocked for same email OR same mobile
        dup_email_same_role = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "AnotherPassword@123",
                "confirm_password": "AnotherPassword@123",
                "full_name": "Duplicate Farmer",
                "phone_number": _unique_phone("97"),
                "role": "FARMER",
                "state": "Maharashtra",
                "district": "Pune",
                "total_land_area": 2.0,
            },
        )
        assert dup_email_same_role.status_code == 400
        assert "already exists" in dup_email_same_role.json()["detail"].lower()

        dup_phone_same_role = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"other_{uuid.uuid4().hex[:8]}@gmail.com",
                "password": "AnotherPassword@123",
                "confirm_password": "AnotherPassword@123",
                "full_name": "Duplicate Buyer Phone",
                "phone_number": shared_phone,
                "role": "CUSTOMER",
                "state": "Maharashtra",
                "district": "Pune",
            },
        )
        assert dup_phone_same_role.status_code == 400
        assert "already exists" in dup_phone_same_role.json()["detail"].lower()

        # Admin remains blocked from public registration
        admin_reg = client.post(
            "/api/v1/auth/register",
            json={
                "email": shared_email,
                "password": "AdminPassword@123",
                "confirm_password": "AdminPassword@123",
                "full_name": "Fake Admin",
                "phone_number": shared_phone,
                "role": "ADMIN",
            },
        )
        assert admin_reg.status_code == 403

        # 4. Pre-password role discovery by BOTH email and mobile returns ONLY role names/labels (ZERO PII)
        for ident in (shared_email, shared_phone):
            lookup = client.post("/api/v1/auth/login/accounts", json={"identifier": ident})
            assert lookup.status_code == 200
            data = lookup.json()
            assert data["multiple_accounts"] is True
            assert data["prompt"] == "Which account would you like to access?"
            assert data["roles"] == [
                {"role": "FARMER", "label": "Farmer"},
                {"role": "CUSTOMER", "label": "Buyer"},
                {"role": "SHOPKEEPER", "label": "Dealer"},
            ]
            raw_text = lookup.text
            assert shared_email not in raw_text
            assert shared_phone not in raw_text
            assert "Multi User" not in raw_text
            assert "user_id" not in raw_text

        # 5. Each account has a distinct DB row & authenticates independently via email AND mobile
        seen_user_ids = set()
        for role_name, (pwd, expected_name) in role_passwords.items():
            for ident in (shared_email, shared_phone):
                login_res = client.post(
                    "/api/v1/auth/login",
                    json={"identifier": ident, "role": role_name, "password": pwd},
                )
                assert login_res.status_code == 200, login_res.text
                tok = login_res.json()
                assert tok["role"] == role_name
                seen_user_ids.add(tok["user_id"])

                me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {tok['access_token']}"})
                assert me_res.status_code == 200
                assert me_res.json()["id"] == tok["user_id"]
                assert me_res.json()["role"] == role_name
                assert me_res.json()["full_name"] == expected_name

        assert len(seen_user_ids) == 3

        # 6. Cross-account password rejection (Farmer password cannot log into Buyer or Dealer)
        wrong_pw_for_buyer = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "role": "CUSTOMER", "password": role_passwords["FARMER"][0]},
        )
        assert wrong_pw_for_buyer.status_code == 401
        assert "incorrect" in wrong_pw_for_buyer.json()["detail"].lower()

        # Login without role on wrong password gives generic 401 (no role enumeration)
        bad_no_role = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "password": "TotallyWrongPassword@999"},
        )
        assert bad_no_role.status_code == 401

        # Login without role on valid password asks for role selection (409)
        ambig_login = client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_email, "password": role_passwords["FARMER"][0]},
        )
        assert ambig_login.status_code == 409


def test_single_account_google_login_and_scoped_password_reset():
    """Verify single-account email/mobile login, Google Login with shared email, and isolated forgot-password."""
    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        single_email = f"single_{uuid.uuid4().hex[:8]}@gmail.com"
        single_phone = _unique_phone("96")
        _register_and_verify_mobile(single_email, single_phone, "CUSTOMER", "SinglePass@123", "Single Buyer")

        # Single-account discovery returns multiple_accounts=False
        assert client.post("/api/v1/auth/login/accounts", json={"identifier": single_email}).json()["multiple_accounts"] is False
        assert client.post("/api/v1/auth/login/accounts", json={"identifier": single_phone}).json()["multiple_accounts"] is False

        # Direct login with email or mobile without passing role works cleanly
        for ident in (single_email, single_phone):
            r = client.post("/api/v1/auth/login", json={"identifier": ident, "password": "SinglePass@123"})
            assert r.status_code == 200
            assert r.json()["role"] == "CUSTOMER"

        # Add a FARMER account on that same email/phone -> test Google Login prefers CUSTOMER
        _register_and_verify_mobile(single_email, single_phone, "FARMER", "FarmerMulti@456", "Multi Farmer")

        mock_id_info = {
            "iss": "https://accounts.google.com",
            "email": single_email,
            "email_verified": True,
            "name": "Single Buyer",
        }
        with patch.object(settings, "GOOGLE_CLIENT_ID", "1234567890-abc.apps.googleusercontent.com"), \
             patch("google.oauth2.id_token.verify_oauth2_token", return_value=mock_id_info):
            g_res = client.post("/api/v1/auth/google", json={"credential": "mock_jwt"})
            assert g_res.status_code == 200, g_res.text
            assert g_res.json()["role"] == "CUSTOMER"

        # Scoped forgot-password targets only the specified role's account
        with patch.object(settings, "SMTP_HOST", ""):
            fp_res = client.post(
                "/api/v1/auth/forgot-password",
                json={"email": single_email, "role": "CUSTOMER"},
            )
            assert fp_res.status_code == 200
            db = SessionLocal()
            try:
                from app.models.user import PasswordResetToken
                buyer_u = db.query(User).filter(User.email == single_email, User.role == UserRole.CUSTOMER).first()
                farmer_u = db.query(User).filter(User.email == single_email, User.role == UserRole.FARMER).first()
                assert db.query(PasswordResetToken).filter(PasswordResetToken.user_id == buyer_u.id).count() == 1
                assert db.query(PasswordResetToken).filter(PasswordResetToken.user_id == farmer_u.id).count() == 0
            finally:
                db.close()

        # Test existing seeded accounts remain completely functional
        for email, pwd, expected_role in [
            ("farmer@agrivision.com", "Farmer@123", "FARMER"),
            ("customer@agrivision.com", "Customer@123", "CUSTOMER"),
            ("shopkeeper@agrivision.com", "Shop@123", "SHOPKEEPER"),
            ("admin@agrivision.com", "Admin@123", "ADMIN"),
        ]:
            res = client.post("/api/v1/auth/login", json={"email": email, "password": pwd})
            assert res.status_code == 200
            assert res.json()["role"] == expected_role


def test_db_migration_and_composite_email_role_constraint():
    """Verify safe schema indexes allow multiple roles per email while enforcing unique (email, role)."""
    run_safe_schema_migrations()
    inspector = inspect(engine)
    indexes = {idx["name"]: idx for idx in inspector.get_indexes("users")}

    assert "ix_users_email" in indexes
    assert indexes["ix_users_email"]["unique"] in (0, False)
    assert "ix_users_phone_number" in indexes
    assert "uq_users_email_role" in indexes
    assert indexes["uq_users_email_role"]["unique"] in (1, True)

    db = SessionLocal()
    try:
        # Existing seeded farmer account is preserved
        assert db.query(User).filter(User.email == "farmer@agrivision.com", User.role == UserRole.FARMER).first() is not None

        # Inserting duplicate (email, role) directly raises DB IntegrityError
        dup_row = User(
            email="farmer@agrivision.com",
            hashed_password="x",
            full_name="Duplicate Seed",
            phone_number=_unique_phone("91"),
            role=UserRole.FARMER,
            is_active=True,
            email_verified=False,
            phone_verified=True,
        )
        db.add(dup_row)
        with pytest.raises(IntegrityError):
            db.commit()
        db.rollback()
    finally:
        db.close()
