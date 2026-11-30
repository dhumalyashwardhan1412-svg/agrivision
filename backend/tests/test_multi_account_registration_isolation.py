import os
import sys
import uuid
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.database.database import Base
from app.database.session import get_db
from app.main import app
from app.models.user import User, UserRole
from app.services.email_service import clear_test_captured_email_otps, get_test_captured_email_otp
from app.services.sms_service import clear_test_captured_otps, get_test_captured_otp


@pytest.fixture()
def isolated_client(tmp_path):
    """Runs tests against a disposable temp SQLite DB without modifying backend/agrivision.db."""
    db_file = tmp_path / "isolated_multi_reg.db"
    test_engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSessionLocal()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    clear_test_captured_email_otps()
    clear_test_captured_otps()
    try:
        with TestClient(app) as c:
            yield c, TestingSessionLocal
    finally:
        clear_test_captured_email_otps()
        clear_test_captured_otps()
        app.dependency_overrides.pop(get_db, None)
        test_engine.dispose()


def _register_and_activate(client: TestClient, email: str, phone: str, role: str, password: str, name: str):
    payload = {
        "email": email,
        "password": password,
        "confirm_password": password,
        "full_name": name,
        "phone_number": phone,
        "role": role,
        "state": "Maharashtra",
        "district": "Pune",
    }
    if role == "FARMER":
        payload["total_land_area"] = 3.5

    with patch.object(settings, "EMAIL_PROVIDER", "mock"):
        res = client.post("/api/v1/auth/register", json=payload)
    if res.status_code != 200:
        return res, None

    data = res.json()
    assert data["requires_verification"] is True
    sid = data["session_id"]
    assert get_test_captured_otp(phone) is None
    otp = get_test_captured_email_otp(email)
    assert otp and len(otp) == 6
    ver = client.post("/api/v1/auth/register/verify-email", json={"session_id": sid, "otp": otp})
    assert ver.status_code == 200 and ver.json()["account_activated"] is True
    assert ver.json()["email_verified"] is True
    assert ver.json()["phone_verified"] is False
    return res, sid


def test_existing_farmer_allows_buyer_and_dealer_but_rejects_duplicate_farmer(isolated_client):
    """Explicitly verifies Cases A, B, C and login role discovery on isolated DB."""
    client, SessionMaker = isolated_client
    shared_email = f"case_{uuid.uuid4().hex[:8]}@gmail.com"
    shared_phone = "9876501234"

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        # Initial Farmer account
        r_farmer, _ = _register_and_activate(
            client, shared_email, shared_phone, "FARMER", "FarmerPass@1", "Existing Farmer"
        )
        assert r_farmer.status_code == 200

        # Case A: Existing Farmer + create Buyer using same email/mobile -> MUST succeed
        r_buyer, _ = _register_and_activate(
            client, shared_email, shared_phone, "CUSTOMER", "BuyerPass@2", "Same Contact Buyer"
        )
        assert r_buyer.status_code == 200, r_buyer.text

        # Case B: Existing Farmer + create Dealer using same email/mobile -> MUST succeed
        r_dealer, _ = _register_and_activate(
            client, shared_email, shared_phone, "SHOPKEEPER", "DealerPass@3", "Same Contact Dealer"
        )
        assert r_dealer.status_code == 200, r_dealer.text

        # Case C: Existing Farmer + create Farmer again using same email/mobile -> MUST fail
        r_dup_farmer, _ = _register_and_activate(
            client, shared_email, shared_phone, "FARMER", "FarmerPass@4", "Dup Farmer"
        )
        assert r_dup_farmer.status_code == 400
        assert r_dup_farmer.json()["detail"] == "A Farmer account with this email already exists."

        # Verify exact roles stored in DB
        db = SessionMaker()
        try:
            rows = db.query(User).filter(User.email == shared_email).order_by(User.id.asc()).all()
            assert [u.role for u in rows] == [UserRole.FARMER, UserRole.CUSTOMER, UserRole.SHOPKEEPER]
            assert all(u.phone_number == shared_phone and u.is_active for u in rows)
        finally:
            db.close()

        # Login discovery returns all 3 available roles for both email and mobile
        for ident in (shared_email, shared_phone):
            lookup = client.post("/api/v1/auth/login/accounts", json={"identifier": ident})
            assert lookup.status_code == 200
            assert lookup.json()["multiple_accounts"] is True
            assert lookup.json()["roles"] == [
                {"role": "FARMER", "label": "Farmer"},
                {"role": "CUSTOMER", "label": "Buyer"},
                {"role": "SHOPKEEPER", "label": "Dealer"},
            ]

        # Each role logs in with its own independent password only
        for role_name, pwd in (("FARMER", "FarmerPass@1"), ("CUSTOMER", "BuyerPass@2"), ("SHOPKEEPER", "DealerPass@3")):
            ok = client.post("/api/v1/auth/login", json={"identifier": shared_email, "role": role_name, "password": pwd})
            assert ok.status_code == 200 and ok.json()["role"] == role_name


def test_buyer_and_dealer_sharing_same_email_and_mobile(isolated_client):
    """Explicitly verifies Buyer + Dealer sharing same email/mobile and correct Login roles."""
    client, SessionMaker = isolated_client
    shared_email = f"bd_{uuid.uuid4().hex[:8]}@gmail.com"
    shared_phone = "9765409876"

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        r_buyer, _ = _register_and_activate(
            client, shared_email, shared_phone, "CUSTOMER", "BuyerOnly@1", "Shared Buyer"
        )
        assert r_buyer.status_code == 200

        r_dealer, _ = _register_and_activate(
            client, shared_email, shared_phone, "SHOPKEEPER", "DealerOnly@2", "Shared Dealer"
        )
        assert r_dealer.status_code == 200

        db = SessionMaker()
        try:
            rows = db.query(User).filter(User.email == shared_email).order_by(User.id.asc()).all()
            assert [u.role for u in rows] == [UserRole.CUSTOMER, UserRole.SHOPKEEPER]
        finally:
            db.close()

        lookup = client.post("/api/v1/auth/login/accounts", json={"identifier": shared_email})
        assert lookup.status_code == 200
        assert lookup.json()["multiple_accounts"] is True
        assert lookup.json()["roles"] == [
            {"role": "CUSTOMER", "label": "Buyer"},
            {"role": "SHOPKEEPER", "label": "Dealer"},
        ]

        assert client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_phone, "role": "CUSTOMER", "password": "BuyerOnly@1"},
        ).status_code == 200
        assert client.post(
            "/api/v1/auth/login",
            json={"identifier": shared_phone, "role": "SHOPKEEPER", "password": "DealerOnly@2"},
        ).status_code == 200
