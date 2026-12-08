import io
import os
import sys
import uuid
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient
from PIL import Image

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.config import settings
from app.core.security import hash_password
from app.database.database import Base, apply_migrations, engine
from app.database.migrations import run_safe_schema_migrations
from app.database.session import SessionLocal
from app.main import app
from app.models.user import FarmerProfile, CustomerProfile, User, UserRole
from app.utils.seed_data import seed_database

Base.metadata.create_all(bind=engine)
apply_migrations()
run_safe_schema_migrations()
seed_database()

client = TestClient(app)


def _make_png_bytes(color=(22, 101, 52)) -> bytes:
    buf = io.BytesIO()
    img = Image.new("RGB", (64, 64), color=color)
    img.save(buf, format="PNG")
    return buf.getvalue()


def _create_user_and_login(email: str, phone: str, full_name: str, role: UserRole) -> tuple[int, str]:
    db = SessionLocal()
    try:
        user = User(
            email=email,
            hashed_password=hash_password("Password@123"),
            full_name=full_name,
            phone_number=phone,
            role=role,
            is_active=True,
            email_verified=True,
            phone_verified=True,
            state="Maharashtra",
            district="Pune",
        )
        db.add(user)
        db.flush()
        if role == UserRole.FARMER:
            db.add(FarmerProfile(user_id=user.id, total_land_area=4.0, farming_experience_years=6))
        elif role == UserRole.CUSTOMER:
            db.add(CustomerProfile(user_id=user.id))
        db.commit()
        db.refresh(user)
        user_id = user.id
    finally:
        db.close()

    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "Password@123", "role": role.value},
    )
    assert login_res.status_code == 200, login_res.text
    return user_id, login_res.json()["access_token"]


def _unique_phone(prefix="96"):
    return f"{prefix}{uuid.uuid4().int % 100000000:08d}"


def test_complete_farmer_profile_and_buyer_upi_payment_workflow():
    suffix = uuid.uuid4().hex[:8]
    farmer_a_email = f"farmer_a_{suffix}@test.com"
    farmer_b_email = f"farmer_b_{suffix}@test.com"
    buyer_email = f"buyer_{suffix}@test.com"

    farmer_a_id, farmer_a_token = _create_user_and_login(
        farmer_a_email, _unique_phone("91"), "Ramesh Patil", UserRole.FARMER
    )
    _, farmer_b_token = _create_user_and_login(
        farmer_b_email, _unique_phone("92"), "Suresh Jadhav", UserRole.FARMER
    )
    _, buyer_token = _create_user_and_login(
        buyer_email, _unique_phone("93"), "Priya Deshmukh", UserRole.CUSTOMER
    )

    fa_headers = {"Authorization": f"Bearer {farmer_a_token}"}
    fb_headers = {"Authorization": f"Bearer {farmer_b_token}"}
    buyer_headers = {"Authorization": f"Bearer {buyer_token}"}

    # 1. Buyer cannot access or edit farmer profile settings
    assert client.get("/api/v1/farmer/profile", headers=buyer_headers).status_code == 403
    assert client.put("/api/v1/farmer/profile", json={"upi_id": "hack@upi"}, headers=buyer_headers).status_code == 403

    # 2. Validation checks on Farmer Profile update (invalid UPI, pincode, IFSC rejected cleanly)
    bad_res = client.put(
        "/api/v1/farmer/profile",
        json={"upi_id": "not-a-valid-upi", "pincode": "123"},
        headers=fa_headers,
    )
    assert bad_res.status_code == 422

    # 3. Farmer A updates Personal, Farm, Address, UPI ID, and Bank info
    upd_res = client.put(
        "/api/v1/farmer/profile",
        json={
            "full_name": "Ramesh K. Patil",
            "farm_name": "Sahyadri Organic Farm",
            "farm_location": "Baramati, Pune",
            "total_land_area": 7.5,
            "primary_crops": "Tomatoes, Onions, Bajra",
            "village": "Malegaon",
            "city": "Baramati",
            "state": "Maharashtra",
            "pincode": "413102",
            "address": "Plot 12, Canal Road",
            "upi_id": "Ramesh.Patil@OKSBI",
            "bank_account_holder": "Ramesh Patil",
            "bank_name": "State Bank of India",
            "bank_account_number": "123456789012",
            "bank_ifsc_code": "sbin0001234",
        },
        headers=fa_headers,
    )
    assert upd_res.status_code == 200, upd_res.text
    prof = upd_res.json()
    assert prof["full_name"] == "Ramesh K. Patil"
    assert prof["farm_name"] == "Sahyadri Organic Farm"
    assert prof["village"] == "Malegaon"
    assert prof["pincode"] == "413102"
    assert prof["upi_id"] == "ramesh.patil@oksbi"
    assert prof["bank_ifsc_code"] == "SBIN0001234"

    # Reject non-image binary upload for QR code
    bad_upload = client.post(
        "/api/v1/farmer/profile/upi-qr",
        files={"file": ("evil.txt", b"not an image", "text/plain")},
        headers=fa_headers,
    )
    assert bad_upload.status_code == 400

    # 4. Upload Farmer A's profile photo + UPI QR code -> test replace & delete -> re-upload
    photo_res = client.post(
        "/api/v1/farmer/profile/photo",
        files={"file": ("avatar.png", _make_png_bytes((20, 80, 40)), "image/png")},
        headers=fa_headers,
    )
    assert photo_res.status_code == 200, photo_res.text
    assert photo_res.json()["url"].startswith("/uploads/")

    qr_res_1 = client.post(
        "/api/v1/farmer/profile/upi-qr",
        files={"file": ("qr1.png", _make_png_bytes((15, 118, 110)), "image/png")},
        headers=fa_headers,
    )
    assert qr_res_1.status_code == 200, qr_res_1.text
    qr_url_1 = qr_res_1.json()["url"]
    assert qr_url_1.startswith("/uploads/")

    # Delete QR clears field cleanly
    del_qr_res = client.delete("/api/v1/farmer/profile/upi-qr", headers=fa_headers)
    assert del_qr_res.status_code == 200
    assert del_qr_res.json()["profile"]["upi_qr_url"] is None

    # Upload fresh replacement QR
    qr_res_2 = client.post(
        "/api/v1/farmer/profile/upi-qr",
        files={"file": ("qr2.png", _make_png_bytes((5, 150, 105)), "image/png")},
        headers=fa_headers,
    )
    assert qr_res_2.status_code == 200
    qr_url_2 = qr_res_2.json()["url"]
    assert qr_url_2.startswith("/uploads/") and qr_url_2 != qr_url_1

    # Farmer B's /farmer/profile NEVER shows Farmer A's UPI ID or bank details
    fb_prof = client.get("/api/v1/farmer/profile", headers=fb_headers).json()
    assert fb_prof["upi_id"] is None
    assert fb_prof["upi_qr_url"] is None
    assert fb_prof["bank_account_number"] is None

    # Generic /users/{id} does not expose private farmer bank info
    user_lookup = client.get(f"/api/v1/users/{farmer_a_id}", headers=buyer_headers).json()
    assert "bank_account_number" not in str(user_lookup.keys())

    # 5. Farmer A publishes a harvest listing (Farmer B also publishes one WITHOUT UPI configured)
    listing_a = client.post(
        "/api/v1/marketplace/listings",
        json={
            "title": f"Organic Farm Tomatoes {suffix}",
            "crop_name": "Tomato",
            "category": "Vegetables",
            "quantity_available": 100.0,
            "unit": "kg",
            "price_per_unit": 42.0,
            "min_order_quantity": 2.0,
            "location_city": "Baramati",
            "state": "Maharashtra",
        },
        headers=fa_headers,
    ).json()

    listing_b = client.post(
        "/api/v1/marketplace/listings",
        json={
            "title": f"Unconfigured UPI Onions {suffix}",
            "crop_name": "Onion",
            "category": "Vegetables",
            "quantity_available": 50.0,
            "unit": "kg",
            "price_per_unit": 30.0,
            "min_order_quantity": 2.0,
            "location_city": "Nashik",
            "state": "Maharashtra",
        },
        headers=fb_headers,
    ).json()

    # 6. Buyer creates UPI order for Farmer A's product -> starts PENDING, NOT PAID, idempotent via client_request_id
    req_id = f"req_{suffix}"
    order_payload = {
        "items": [{"listing_id": listing_a["id"], "quantity": 5.0}],
        "delivery_name": "Priya Deshmukh",
        "delivery_phone": "+91 98220 11223",
        "delivery_address": "Baner Road, Flat 9",
        "delivery_city": "Pune",
        "delivery_pincode": "411045",
        "payment_method": "UPI",
        "client_request_id": req_id,
    }
    o_res_1 = client.post("/api/v1/orders", json=order_payload, headers=buyer_headers)
    assert o_res_1.status_code == 200, o_res_1.text
    order_a = o_res_1.json()
    assert order_a["total_amount_inr"] == 210.0  # backend computed 5 * 42
    assert order_a["payment_status"] == "PENDING"
    assert order_a["payment_reference"] is None

    # Duplicate request with same client_request_id returns exact existing order without double-deducting stock
    o_res_dup = client.post("/api/v1/orders", json=order_payload, headers=buyer_headers)
    assert o_res_dup.status_code == 200
    assert o_res_dup.json()["id"] == order_a["id"]
    listing_after = client.get(f"/api/v1/marketplace/listings/{listing_a['id']}").json()
    assert listing_after["quantity_available"] == 95.0

    # 7. Payment details returns Farmer A's actual UPI ID & QR code
    pay_details = client.get(f"/api/v1/orders/{order_a['id']}/payment-details", headers=buyer_headers)
    assert pay_details.status_code == 200
    pd = pay_details.json()
    assert pd["farmer_name"] == "Ramesh K. Patil"
    assert pd["upi_id"] == "ramesh.patil@oksbi"
    assert pd["upi_qr_url"] == qr_url_2
    assert pd["upi_configured"] is True
    assert pd["payment_status"] == "PENDING"

    # Farmer B CANNOT access Farmer A's order or payment details
    assert client.get(f"/api/v1/orders/{order_a['id']}/payment-details", headers=fb_headers).status_code == 403
    assert client.post(f"/api/v1/orders/{order_a['id']}/test-payment/confirm", json={}, headers=fb_headers).status_code == 403

    # Buyer CANNOT mark order paid via fulfillment status endpoint
    assert client.patch(
        f"/api/v1/orders/{order_a['id']}/status",
        json={"status": "DELIVERED"},
        headers=buyer_headers,
    ).status_code == 403

    # Opening payment details did NOT mark the order paid
    assert client.get(f"/api/v1/orders/{order_a['id']}", headers=buyer_headers).json()["payment_status"] == "PENDING"

    # 8. Simulate failed payment -> PAID remains False -> Retry -> Simulate Successful Payment -> PAID
    fail_res = client.post(f"/api/v1/orders/{order_a['id']}/test-payment/fail", json={}, headers=buyer_headers)
    assert fail_res.status_code == 200
    assert fail_res.json()["payment_status"] == "FAILED"

    confirm_res = client.post(f"/api/v1/orders/{order_a['id']}/test-payment/confirm", json={}, headers=buyer_headers)
    assert confirm_res.status_code == 200, confirm_res.text
    confirmed = confirm_res.json()
    assert confirmed["payment_status"] == "PAID"
    assert confirmed["payment_mode"] == "TEST_MODE"
    assert confirmed["payment_reference"].startswith("AGRV-TEST-")

    # Duplicate payment confirmation is strictly rejected with 409 Conflict
    dup_confirm = client.post(f"/api/v1/orders/{order_a['id']}/test-payment/confirm", json={}, headers=buyer_headers)
    assert dup_confirm.status_code == 409

    # Order appears PAID in both Buyer order history & Farmer A's incoming orders (NOT Farmer B's)
    buyer_orders = client.get("/api/v1/orders/my-orders", headers=buyer_headers).json()
    assert any(o["id"] == order_a["id"] and o["payment_status"] == "PAID" for o in buyer_orders)

    fa_orders = client.get("/api/v1/orders/my-orders", headers=fa_headers).json()
    assert any(o["id"] == order_a["id"] and o["payment_status"] == "PAID" for o in fa_orders)

    fb_orders = client.get("/api/v1/orders/my-orders", headers=fb_headers).json()
    assert not any(o["id"] == order_a["id"] for o in fb_orders)

    # 9. Farmer B without UPI -> Buyer sees upi_configured=False & cannot confirm UPI test payment -> cancels & stock restores
    order_b_res = client.post(
        "/api/v1/orders",
        json={
            "items": [{"listing_id": listing_b["id"], "quantity": 4.0}],
            "delivery_name": "Priya Deshmukh",
            "delivery_phone": "+91 98220 11223",
            "delivery_address": "Baner Road, Flat 9",
            "delivery_city": "Pune",
            "delivery_pincode": "411045",
            "payment_method": "UPI",
        },
        headers=buyer_headers,
    )
    assert order_b_res.status_code == 200
    order_b = order_b_res.json()

    pd_b = client.get(f"/api/v1/orders/{order_b['id']}/payment-details", headers=buyer_headers).json()
    assert pd_b["upi_configured"] is False
    assert pd_b["upi_id"] is None
    assert pd_b["upi_qr_url"] is None

    no_upi_confirm = client.post(f"/api/v1/orders/{order_b['id']}/test-payment/confirm", json={}, headers=buyer_headers)
    assert no_upi_confirm.status_code == 400
    assert "unavailable" in no_upi_confirm.json()["detail"].lower()

    cancel_res = client.post(f"/api/v1/orders/{order_b['id']}/test-payment/cancel", json={}, headers=buyer_headers)
    assert cancel_res.status_code == 200
    assert cancel_res.json()["payment_status"] == "CANCELLED"
    listing_b_restored = client.get(f"/api/v1/marketplace/listings/{listing_b['id']}").json()
    assert listing_b_restored["quantity_available"] == 50.0

    # Confirming cancelled order is blocked
    assert client.post(f"/api/v1/orders/{order_b['id']}/test-payment/confirm", json={}, headers=buyer_headers).status_code == 400

    # 10. Test payment simulation disabled guard
    with patch.object(settings, "ENABLE_TEST_PAYMENTS", False):
        disabled_res = client.post(f"/api/v1/orders/{order_a['id']}/test-payment/confirm", json={}, headers=buyer_headers)
        assert disabled_res.status_code == 403
