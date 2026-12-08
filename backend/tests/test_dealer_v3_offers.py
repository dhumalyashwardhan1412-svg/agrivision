import sys
import os
import uuid
from datetime import datetime, timezone, timedelta
from unittest.mock import patch
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings
from app.core.security import create_access_token
from app.database.database import Base, SessionLocal, apply_migrations, engine
from app.database.migrations import run_safe_schema_migrations
from app.models.user import User, UserRole
from app.services.email_service import (
    clear_test_captured_email_otps,
    get_test_captured_email_otp,
)
from app.utils.seed_data import seed_database

Base.metadata.create_all(bind=engine)
apply_migrations()
run_safe_schema_migrations()
seed_database()

client = TestClient(app)

def test_dealer_v3_complete_suite():
    db = SessionLocal()
    try:
        dealer = db.query(User).filter(User.email == 'shopkeeper@agrivision.com').first()
        assert dealer is not None, 'Dealer user must exist'
        token = create_access_token(dealer.id, dealer.role.value)
        headers = {'Authorization': f'Bearer {token}'}

        farmer = db.query(User).filter(User.email == 'farmer@agrivision.com').first()
        farmer_token = create_access_token(farmer.id, farmer.role.value)
        farmer_headers = {'Authorization': f'Bearer {farmer_token}'}

        # 1. Test unauthenticated request
        res = client.get('/api/v1/dealer/discounts')
        assert res.status_code == 401, f'Expected 401, got {res.status_code}'

        # 2. Test forbidden role (Farmer accessing dealer endpoints)
        res = client.get('/api/v1/dealer/discounts', headers=farmer_headers)
        assert res.status_code == 403, f'Expected 403, got {res.status_code}'

        # 3. Test GET /dealer/products
        res = client.get('/api/v1/dealer/products', headers=headers)
        assert res.status_code == 200, f'Expected 200, got {res.status_code}'
        products = res.json()
        assert isinstance(products, list), 'Expected list of products'
        assert len(products) > 0, 'Expected dealer to have products'
        p = products[0]
        assert 'id' in p and 'name' in p and 'price' in p and 'stock_quantity' in p

        # 4. Test GET /dealer/discounts
        res = client.get('/api/v1/dealer/discounts', headers=headers)
        assert res.status_code == 200, f'Expected 200, got {res.status_code}'
        assert isinstance(res.json(), list)

        # 5. Test POST /dealer/discounts validation
        # 5a. Invalid product id
        res = client.post('/api/v1/dealer/discounts', json={
            'product_id': 999999,
            'title': 'Test Offer',
            'discount_type': 'PERCENTAGE',
            'discount_value': 10,
            'min_quantity': 1,
            'start_date': datetime.now(timezone.utc).isoformat(),
            'end_date': (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        }, headers=headers)
        assert res.status_code == 404, f'Expected 404, got {res.status_code}'

        # 5b. Percentage > 90
        res = client.post('/api/v1/dealer/discounts', json={
            'product_id': p['id'],
            'title': 'Test Offer',
            'discount_type': 'PERCENTAGE',
            'discount_value': 95,
            'min_quantity': 1,
            'start_date': datetime.now(timezone.utc).isoformat(),
            'end_date': (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
        }, headers=headers)
        assert res.status_code == 400, f'Expected 400, got {res.status_code}'

        # 5c. End date before start date
        res = client.post('/api/v1/dealer/discounts', json={
            'product_id': p['id'],
            'title': 'Test Offer',
            'discount_type': 'PERCENTAGE',
            'discount_value': 10,
            'min_quantity': 1,
            'start_date': (datetime.now(timezone.utc) + timedelta(days=10)).isoformat(),
            'end_date': datetime.now(timezone.utc).isoformat()
        }, headers=headers)
        assert res.status_code == 400, f'Expected 400, got {res.status_code}'

        # 5d. Valid creation with max_discount_cap
        res = client.post('/api/v1/dealer/discounts', json={
            'product_id': p['id'],
            'title': 'Automated Test Discount',
            'discount_type': 'PERCENTAGE',
            'discount_value': 12.5,
            'min_quantity': 2,
            'max_discount_cap': 150.0,
            'start_date': datetime.now(timezone.utc).isoformat(),
            'end_date': (datetime.now(timezone.utc) + timedelta(days=15)).isoformat(),
            'description': 'Valid on test items'
        }, headers=headers)
        assert res.status_code == 201, f'Expected 201, got {res.status_code}: {res.text}'
        created_disc = res.json()
        assert created_disc['product_name'] == p['name']
        assert created_disc['max_discount_cap'] == 150.0
        assert created_disc['discount_value'] == 12.5
        disc_id = created_disc['id']

        # 6. Test PUT /dealer/discounts/{id}/toggle
        res = client.put(f'/api/v1/dealer/discounts/{disc_id}/toggle', headers=headers)
        assert res.status_code == 200
        assert res.json()['is_active'] is False

        # 7. Test DELETE /dealer/discounts/{id}
        res = client.delete(f'/api/v1/dealer/discounts/{disc_id}', headers=headers)
        assert res.status_code == 200
        assert res.json()['deleted'] is True

        # 8. Test GET /dealer/low-stock
        res = client.get('/api/v1/dealer/low-stock', headers=headers)
        assert res.status_code == 200
        assert isinstance(res.json(), list)

        # 9. Test GET /dealer/demand-insights
        res = client.get('/api/v1/dealer/demand-insights', headers=headers)
        assert res.status_code == 200
        data = res.json()
        assert 'shop_name' in data
        assert 'forecasts' in data
        assert isinstance(data['forecasts'], list)
        assert 'overall_trend' in data

        # 10. Test newly registered dealer (email-only registration + OTP activation)
        clear_test_captured_email_otps()
        new_dealer_email = f"dealer_v3_{uuid.uuid4().hex[:8]}@test.com"
        new_dealer_password = "Password@123"
        with (
            patch.object(settings, "APP_ENV", "development"),
            patch.object(settings, "EMAIL_PROVIDER", "mock"),
        ):
            reg_res = client.post('/api/v1/auth/register', json={
                'email': new_dealer_email,
                'password': new_dealer_password,
                'full_name': 'Dealer Offer Tester',
                'role': UserRole.SHOPKEEPER.value,
                'state': 'Maharashtra',
                'district': 'Pune',
            })
            assert reg_res.status_code == 200, reg_res.text
            reg_data = reg_res.json()
            assert reg_data['success'] is True
            assert reg_data['requires_verification'] is True
            assert reg_data['account_activated'] is False

            otp = get_test_captured_email_otp(new_dealer_email)
            assert otp is not None and len(otp) == 6

            verify_res = client.post('/api/v1/auth/register/verify-email', json={
                'session_id': reg_data['session_id'],
                'otp': otp,
            })
            assert verify_res.status_code == 200, verify_res.text
            verify_data = verify_res.json()
            assert verify_data['email_verified'] is True
            assert verify_data['account_activated'] is True

        login_res = client.post('/api/v1/auth/login', json={
            'email': new_dealer_email,
            'password': new_dealer_password,
        })
        assert login_res.status_code == 200, login_res.text
        new_dealer_token = login_res.json()['access_token']
        new_dealer_headers = {'Authorization': f'Bearer {new_dealer_token}'}

        res = client.get('/api/v1/dealer/products', headers=new_dealer_headers)
        assert res.status_code == 200
        res = client.get('/api/v1/dealer/discounts', headers=new_dealer_headers)
        assert res.status_code == 200
        res = client.get('/api/v1/dealer/low-stock', headers=new_dealer_headers)
        assert res.status_code == 200
        res = client.get('/api/v1/dealer/demand-insights', headers=new_dealer_headers)
        assert res.status_code == 200
        assert res.json()['shop_name'] is not None

        print('ALL DEALER V3 TESTS PASSED!')
    finally:
        db.close()

if __name__ == '__main__':
    test_dealer_v3_complete_suite()
