import json
import os
import sys
import uuid
from datetime import datetime, timedelta, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.core.security import create_access_token, hash_password
from app.database.database import Base
from app.database.session import get_db
from app.main import app
from app.models.ai_analysis import AIAnalysis
from app.models.audit_log import AuditLog
from app.models.crop import Crop
from app.models.dealer_discount import DealerDiscount, DiscountType
from app.models.equipment import Equipment, EquipmentRental
from app.models.farm import Farm, LandParcel
from app.models.listing import CropListing, ListingStatus, Review
from app.models.notification import Notification
from app.models.offer import NegotiationActionType, Offer, OfferNegotiation, OfferStatus
from app.models.offline_sync import OfflineSyncRecord, SyncStatus
from app.models.order import Order, OrderItem, OrderStatus
from app.models.requirement import BuyerRequirement, RequirementStatus
from app.models.review import ReviewType, TransactionReview
from app.models.scheme import GovernmentScheme, GovernmentType, SavedScheme, SchemeCategory
from app.models.shop import Shop, ShopProduct
from app.models.user import (
    CustomerProfile,
    DualRegistrationOTP,
    FarmerProfile,
    ModerationAction,
    ModerationActionType,
    PasswordResetToken,
    RegistrationVerificationSession,
    ReportStatus,
    ShopkeeperProfile,
    User,
    UserAccountStatus,
    UserReport,
    UserRole,
    UserVerificationStatus,
)
from app.services.email_service import clear_test_captured_email_otps, get_test_captured_email_otp
from app.services.sms_service import clear_test_captured_otps, get_test_captured_otp


@pytest.fixture()
def isolated_env(tmp_path):
    """Isolated temp SQLite database with strict foreign_keys=ON; never touches agrivision.db."""
    db_path = tmp_path / "admin_delete_isolated.db"
    test_engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})

    @event.listens_for(test_engine, "connect")
    def _set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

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

    db = TestingSessionLocal()
    admin = User(
        email="admin@isolated.test",
        hashed_password=hash_password("AdminPass@123"),
        full_name="System Admin",
        phone_number="9999900001",
        role=UserRole.ADMIN,
        is_active=True,
        email_verified=True,
        phone_verified=True,
        status=UserAccountStatus.ACTIVE,
        verification_status=UserVerificationStatus.VERIFIED,
    )
    second_admin = User(
        email="admin2@isolated.test",
        hashed_password=hash_password("AdminPass@456"),
        full_name="Protected Admin",
        phone_number="9999900002",
        role=UserRole.ADMIN,
        is_active=True,
        email_verified=True,
        phone_verified=True,
        status=UserAccountStatus.ACTIVE,
        verification_status=UserVerificationStatus.VERIFIED,
    )
    crop = Crop(name="Wheat", category="Cereal", growing_season="Rabi")
    scheme = GovernmentScheme(
        scheme_code="PM-KISAN-TEST",
        name="PM KISAN Test",
        government_type=GovernmentType.CENTRAL,
        category=SchemeCategory.SUBSIDY,
        short_description="Income support scheme",
        benefits="Rs 6000 per year",
        eligibility_criteria_text="Small and marginal farmers",
        required_documents="Aadhaar, Land Records",
    )
    equipment = Equipment(name="Test Tractor", category="Tractor", daily_rental_rate_inr=1200.0)
    db.add_all([admin, second_admin, crop, scheme, equipment])
    db.commit()
    db.refresh(admin)
    db.refresh(second_admin)
    db.refresh(crop)
    db.refresh(scheme)
    db.refresh(equipment)
    admin_id = admin.id
    second_admin_id = second_admin.id
    crop_id = crop.id
    scheme_id = scheme.id
    equipment_id = equipment.id
    db.close()

    try:
        with TestClient(app) as client:
            yield {
                "client": client,
                "SessionLocal": TestingSessionLocal,
                "admin_id": admin_id,
                "second_admin_id": second_admin_id,
                "admin_headers": {"Authorization": f"Bearer {create_access_token(admin_id, 'ADMIN')}"},
                "crop_id": crop_id,
                "scheme_id": scheme_id,
                "equipment_id": equipment_id,
            }
    finally:
        clear_test_captured_email_otps()
        clear_test_captured_otps()
        app.dependency_overrides.pop(get_db, None)
        test_engine.dispose()


def _register_and_verify(client: TestClient, email: str, phone: str, role: str, password: str, name: str):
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
        payload["total_land_area"] = 4.0
    with patch.object(settings, "EMAIL_PROVIDER", "mock"):
        reg = client.post("/api/v1/auth/register", json=payload)
    assert reg.status_code == 200, reg.text
    sid = reg.json()["session_id"]
    assert sid
    otp = get_test_captured_email_otp(email)
    assert otp and len(otp) == 6
    ver = client.post("/api/v1/auth/register/verify-email", json={"session_id": sid, "otp": otp})
    assert ver.status_code == 200 and ver.json()["account_activated"] is True


def test_delete_farmer_buyer_dealer_with_full_associations_and_shared_safety(isolated_env):
    """Covers A, B, C, I: Deleting Farmer, Buyer, and Dealer removes user-owned records & preserves shared data."""
    client = isolated_env["client"]
    SessionLocal = isolated_env["SessionLocal"]
    admin_headers = isolated_env["admin_headers"]

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        _register_and_verify(client, "farmer_del@test.com", "9811110001", "FARMER", "FarmerPass@1", "Del Farmer")
        _register_and_verify(client, "buyer_del@test.com", "9811110002", "CUSTOMER", "BuyerPass@2", "Del Buyer")
        _register_and_verify(client, "dealer_del@test.com", "9811110003", "SHOPKEEPER", "DealerPass@3", "Del Dealer")
        _register_and_verify(client, "bystander@test.com", "9811110004", "CUSTOMER", "Bystander@4", "Bystander Buyer")

    db = SessionLocal()
    try:
        farmer = db.query(User).filter(User.email == "farmer_del@test.com").first()
        buyer = db.query(User).filter(User.email == "buyer_del@test.com").first()
        dealer = db.query(User).filter(User.email == "dealer_del@test.com").first()
        bystander = db.query(User).filter(User.email == "bystander@test.com").first()

        # Seed rich user-owned records for Farmer, Buyer, and Dealer
        farm = farmer.farmer_profile.farms[0]
        db.add(LandParcel(farm_id=farm.id, parcel_name="North Plot", area_acres=2.0))
        db.add(AIAnalysis(user_id=farmer.id, farm_id=farm.id, analysis_type="CROP_DISEASE_DIAGNOSIS"))
        db.add(SavedScheme(farmer_id=farmer.farmer_profile.id, scheme_id=isolated_env["scheme_id"]))
        db.add(
            EquipmentRental(
                equipment_id=isolated_env["equipment_id"],
                farmer_id=farmer.farmer_profile.id,
                start_date=datetime.now(timezone.utc),
                end_date=datetime.now(timezone.utc) + timedelta(days=2),
                total_days=2,
                daily_rate_applied=1200.0,
                total_cost_inr=2400.0,
            )
        )
        listing = CropListing(
            farmer_id=farmer.farmer_profile.id,
            crop_id=isolated_env["crop_id"],
            title="Fresh Harvest Wheat",
            crop_name="Wheat",
            quantity_available=500.0,
            price_per_unit=30.0,
            location_city="Pune",
            state="Maharashtra",
            status=ListingStatus.ACTIVE,
        )
        db.add(listing)
        db.flush()

        # Bystander order referencing Farmer's listing should stay intact with listing_id=None
        bystander_order = Order(
            order_number="ORD-BYSTANDER-1",
            customer_id=bystander.customer_profile.id,
            farmer_id=None,
            total_amount_inr=300.0,
            delivery_name="Bystander Buyer",
            delivery_phone="9811110004",
            delivery_address="Pune",
            delivery_city="Pune",
            delivery_pincode="411001",
            status=OrderStatus.PENDING,
        )
        db.add(bystander_order)
        db.flush()
        bystander_item = OrderItem(
            order_id=bystander_order.id,
            listing_id=listing.id,
            item_title="Wheat",
            quantity=10.0,
            unit_price=30.0,
            subtotal_inr=300.0,
        )
        db.add(bystander_item)

        db.add(Review(listing_id=listing.id, reviewer_id=buyer.id, rating=5, comment="Fresh"))

        req = BuyerRequirement(
            buyer_id=buyer.customer_profile.id,
            title="Need 200 Quintal Wheat",
            crop_name="Wheat",
            quantity=200.0,
            target_price=3200.0,
            location_city="Pune",
            state="Maharashtra",
            status=RequirementStatus.OPEN,
        )
        db.add(req)
        db.flush()

        offer = Offer(
            offer_code="OFF-TEST-001",
            requirement_id=req.id,
            listing_id=listing.id,
            buyer_id=buyer.customer_profile.id,
            farmer_id=farmer.farmer_profile.id,
            produce_name="Wheat",
            quantity=200.0,
            offered_price=3100.0,
            status=OfferStatus.PENDING,
        )
        db.add(offer)
        db.flush()
        db.add(
            OfferNegotiation(
                offer_id=offer.id,
                sender_user_id=farmer.id,
                sender_role="FARMER",
                action_type=NegotiationActionType.COUNTERED,
                offered_price=3150.0,
                quantity=200.0,
                message="Counter offer",
            )
        )
        db.add(
            TransactionReview(
                review_type=ReviewType.BUYER_TO_FARMER,
                offer_id=offer.id,
                reviewer_id=buyer.id,
                target_user_id=farmer.id,
                rating=5,
                comment="Great",
            )
        )

        shop = Shop(
            owner_id=dealer.shopkeeper_profile.id,
            shop_name="Agri Store",
            address="Main Road",
            state="Maharashtra",
            district="Pune",
            contact_phone="9811110003",
        )
        db.add(shop)
        db.flush()
        prod = ShopProduct(shop_id=shop.id, name="Urea Bag", category="Fertilizer", price=350.0)
        db.add(prod)
        db.flush()
        db.add(
            DealerDiscount(
                shop_id=shop.id,
                product_id=prod.id,
                title="Festival 10% Off",
                discount_type=DiscountType.PERCENTAGE,
                discount_value=10.0,
                start_date=datetime.now(timezone.utc),
                end_date=datetime.now(timezone.utc) + timedelta(days=7),
            )
        )

        for u in (farmer, buyer, dealer):
            db.add(Notification(user_id=u.id, title="Hi", message="Test"))
            db.add(
                OfflineSyncRecord(
                    user_id=u.id,
                    user_role=u.role.value,
                    sync_item_type="FARM_LOG",
                    payload={"ok": True},
                    status=SyncStatus.SYNCED,
                )
            )
            db.add(
                PasswordResetToken(
                    user_id=u.id,
                    token_hash=uuid.uuid4().hex,
                    expires_at=datetime.now(timezone.utc) + timedelta(minutes=15),
                )
            )
            db.add(
                UserReport(
                    reporter_id=bystander.id,
                    reported_user_id=u.id,
                    reason="Spam",
                    description="Test report",
                    status=ReportStatus.PENDING,
                )
            )
        db.add(
            ModerationAction(
                user_id=farmer.id,
                admin_id=isolated_env["admin_id"],
                action=ModerationActionType.WARNING,
                reason="Test warn",
            )
        )
        db.commit()

        farmer_id, buyer_id, dealer_id = farmer.id, buyer.id, dealer.id
        bystander_order_id = bystander_order.id
    finally:
        db.close()

    # Delete Farmer, Buyer, Dealer via Admin API
    for uid, expected_role in ((farmer_id, "FARMER"), (buyer_id, "CUSTOMER"), (dealer_id, "SHOPKEEPER")):
        res = client.delete(f"/api/v1/admin/users/{uid}", headers=admin_headers)
        assert res.status_code == 200, res.text
        data = res.json()
        assert data["success"] is True
        assert data["deleted_user_id"] == uid
        assert data["deleted_role"] == expected_role

    # Verify DB cleanup, preserved shared data, bystander order, and audit logs
    db = SessionLocal()
    try:
        assert db.query(User).filter(User.id.in_([farmer_id, buyer_id, dealer_id])).count() == 0
        assert db.query(FarmerProfile).filter(FarmerProfile.user_id == farmer_id).count() == 0
        assert db.query(CustomerProfile).filter(CustomerProfile.user_id == buyer_id).count() == 0
        assert db.query(ShopkeeperProfile).filter(ShopkeeperProfile.user_id == dealer_id).count() == 0
        assert db.query(Shop).count() == 0
        assert db.query(ShopProduct).count() == 0
        assert db.query(DealerDiscount).count() == 0
        assert db.query(BuyerRequirement).count() == 0
        assert db.query(Offer).count() == 0
        assert db.query(RegistrationVerificationSession).filter(
            RegistrationVerificationSession.user_id.in_([farmer_id, buyer_id, dealer_id])
        ).count() == 0
        assert db.query(DualRegistrationOTP).filter(
            DualRegistrationOTP.user_id.in_([farmer_id, buyer_id, dealer_id])
        ).count() == 0

        # Shared entities & bystander data untouched
        assert db.query(Crop).filter(Crop.id == isolated_env["crop_id"]).first() is not None
        assert db.query(GovernmentScheme).filter(GovernmentScheme.id == isolated_env["scheme_id"]).first() is not None
        assert db.query(Equipment).filter(Equipment.id == isolated_env["equipment_id"]).first() is not None
        preserved_item = db.query(OrderItem).filter(OrderItem.order_id == bystander_order_id).first()
        assert preserved_item is not None and preserved_item.listing_id is None

        # Audit logs recorded cleanly for all 3 deletions without secrets
        audits = db.query(AuditLog).filter(AuditLog.action == "ACCOUNT_DELETED").all()
        assert len(audits) == 3
        for a in audits:
            assert a.user_id == isolated_env["admin_id"]
            assert a.entity_type == "User"
            serialized = json.dumps({"before": a.before_state, "after": a.after_state})
            assert "Pass@" not in serialized and "otp" not in serialized.lower() and "hashed_password" not in serialized
    finally:
        db.close()


def test_authorization_self_protection_and_rollback(isolated_env):
    """Covers D, E, J, K: Non-admin blocked, admin self/system protection, atomic rollback, suspend preserved."""
    client = isolated_env["client"]
    SessionLocal = isolated_env["SessionLocal"]
    admin_headers = isolated_env["admin_headers"]

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        _register_and_verify(client, "norm_farmer@test.com", "9822220001", "FARMER", "NormPass@1", "Normal Farmer")

    db = SessionLocal()
    try:
        target = db.query(User).filter(User.email == "norm_farmer@test.com").first()
        target_id = target.id
    finally:
        db.close()

    # D. Unauthenticated & normal user blocked
    assert client.delete(f"/api/v1/admin/users/{target_id}").status_code == 401
    farmer_tok = client.post("/api/v1/auth/login", json={"identifier": "norm_farmer@test.com", "password": "NormPass@1"}).json()["access_token"]
    assert client.delete(
        f"/api/v1/admin/users/{target_id}",
        headers={"Authorization": f"Bearer {farmer_tok}"},
    ).status_code == 403

    # E. Admin cannot delete own account or protected Admin account
    self_res = client.delete(f"/api/v1/admin/users/{isolated_env['admin_id']}", headers=admin_headers)
    assert self_res.status_code == 400
    assert "own administrator account" in self_res.json()["detail"].lower()

    other_admin_res = client.delete(f"/api/v1/admin/users/{isolated_env['second_admin_id']}", headers=admin_headers)
    assert other_admin_res.status_code == 403

    # K. Existing Suspend & Reactivate work cleanly
    susp_res = client.post(
        f"/api/v1/admin/users/{target_id}/suspend",
        json={"reason": "Policy check", "duration_days": 5},
        headers=admin_headers,
    )
    assert susp_res.status_code == 200 and susp_res.json()["status"] == "SUSPENDED"
    act_res = client.post(f"/api/v1/admin/users/{target_id}/activate", headers=admin_headers)
    assert act_res.status_code == 200 and act_res.json()["status"] == "ACTIVE"

    # J. Failed deletion rolls back safely (zero partial deletion)
    with patch("app.services.user_deletion_service.log_audit_event", side_effect=RuntimeError("Simulated audit write error")):
        fail_res = client.delete(f"/api/v1/admin/users/{target_id}", headers=admin_headers)
        assert fail_res.status_code == 500

    db = SessionLocal()
    try:
        still_there = db.query(User).filter(User.id == target_id).first()
        assert still_there is not None
        assert still_there.farmer_profile is not None
        assert len(still_there.farmer_profile.farms) == 1
        assert db.query(RegistrationVerificationSession).filter(RegistrationVerificationSession.user_id == target_id).count() == 1
    finally:
        db.close()


def test_multi_account_delete_one_preserves_siblings_and_google_login(isolated_env):
    """Covers F, G, H, L: Deleting Farmer leaves Buyer & Dealer sharing same email/mobile working + Google Login."""
    client = isolated_env["client"]
    SessionLocal = isolated_env["SessionLocal"]
    admin_headers = isolated_env["admin_headers"]

    shared_email = "shared_multi@gmail.com"
    shared_phone = "9833330001"

    with patch.object(settings, "APP_ENV", "development"), patch.object(settings, "SMS_PROVIDER", "mock"):
        _register_and_verify(client, shared_email, shared_phone, "FARMER", "FarmerMulti@1", "Shared Farmer")
        _register_and_verify(client, shared_email, shared_phone, "CUSTOMER", "BuyerMulti@2", "Shared Buyer")
        _register_and_verify(client, shared_email, shared_phone, "SHOPKEEPER", "DealerMulti@3", "Shared Dealer")

    db = SessionLocal()
    try:
        farmer = db.query(User).filter(User.email == shared_email, User.role == UserRole.FARMER).first()
        buyer = db.query(User).filter(User.email == shared_email, User.role == UserRole.CUSTOMER).first()
        dealer = db.query(User).filter(User.email == shared_email, User.role == UserRole.SHOPKEEPER).first()
        assert farmer and buyer and dealer
        farmer_id, buyer_id, dealer_id = farmer.id, buyer.id, dealer.id
    finally:
        db.close()

    # Delete ONLY Farmer account by user ID
    del_res = client.delete(f"/api/v1/admin/users/{farmer_id}", headers=admin_headers)
    assert del_res.status_code == 200
    assert del_res.json()["deleted_user_id"] == farmer_id
    assert del_res.json()["deleted_role"] == "FARMER"

    # F. Buyer & Dealer rows and their OTP/session rows remain intact
    db = SessionLocal()
    try:
        assert db.query(User).filter(User.id == farmer_id).first() is None
        assert db.query(User).filter(User.id == buyer_id).first() is not None
        assert db.query(User).filter(User.id == dealer_id).first() is not None
        assert db.query(DualRegistrationOTP).filter(DualRegistrationOTP.user_id == buyer_id).count() >= 1
        assert db.query(DualRegistrationOTP).filter(DualRegistrationOTP.user_id == dealer_id).count() >= 1
    finally:
        db.close()

    # G. Deleted Farmer account cannot log in; /login/accounts lists only Buyer & Dealer
    assert client.post(
        "/api/v1/auth/login",
        json={"identifier": shared_email, "role": "FARMER", "password": "FarmerMulti@1"},
    ).status_code == 401

    lookup = client.post("/api/v1/auth/login/accounts", json={"identifier": shared_phone})
    assert lookup.status_code == 200
    assert lookup.json()["multiple_accounts"] is True
    assert lookup.json()["roles"] == [
        {"role": "CUSTOMER", "label": "Buyer"},
        {"role": "SHOPKEEPER", "label": "Dealer"},
    ]

    # H. Remaining Buyer & Dealer log in via BOTH email and mobile with their own passwords
    for ident in (shared_email, shared_phone):
        b_login = client.post("/api/v1/auth/login", json={"identifier": ident, "role": "CUSTOMER", "password": "BuyerMulti@2"})
        assert b_login.status_code == 200 and b_login.json()["user_id"] == buyer_id
        d_login = client.post("/api/v1/auth/login", json={"identifier": ident, "role": "SHOPKEEPER", "password": "DealerMulti@3"})
        assert d_login.status_code == 200 and d_login.json()["user_id"] == dealer_id

    # L. Google Login continues working cleanly on shared email
    mock_id_info = {
        "iss": "https://accounts.google.com",
        "email": shared_email,
        "email_verified": True,
        "name": "Shared Buyer",
    }
    with patch.object(settings, "GOOGLE_CLIENT_ID", "1234567890-abc.apps.googleusercontent.com"), \
         patch("google.oauth2.id_token.verify_oauth2_token", return_value=mock_id_info):
        g_res = client.post("/api/v1/auth/google", json={"credential": "mock_jwt"})
        assert g_res.status_code == 200 and g_res.json()["user_id"] == buyer_id
