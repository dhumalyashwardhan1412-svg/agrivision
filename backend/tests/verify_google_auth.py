import sys
import os
import uuid
from unittest.mock import patch
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from fastapi.testclient import TestClient
from app.main import app
from app.core.config import settings
from app.database.session import SessionLocal
from app.models.user import User, UserRole, CustomerProfile

client = TestClient(app)

def run_tests():
    # 1. Verify config loaded cleanly without markdown fences or malformed placeholder
    assert settings.PROJECT_NAME == "AgriVision", f"Unexpected PROJECT_NAME: {settings.PROJECT_NAME!r}"
    assert settings.GOOGLE_CLIENT_ID == "", f"Expected empty GOOGLE_CLIENT_ID when unconfigured, got: {settings.GOOGLE_CLIENT_ID!r}"
    print("[PASS] Backend .env loaded cleanly; malformed placeholder cleared.")

    # 2. Verify /auth/google returns 501 when GOOGLE_CLIENT_ID is empty
    res_unconf = client.post("/api/v1/auth/google", json={"credential": "dummy_token"})
    assert res_unconf.status_code == 501, f"Expected 501, got {res_unconf.status_code}: {res_unconf.text}"
    print("[PASS] /api/v1/auth/google returns 501 cleanly when GOOGLE_CLIENT_ID is not yet configured.")

    # 3. Verify /auth/google works end-to-end when GOOGLE_CLIENT_ID is set and Google token is valid
    test_email = f"google_user_{uuid.uuid4().hex[:8]}@gmail.com"
    mock_id_info = {
        "iss": "https://accounts.google.com",
        "email": test_email,
        "email_verified": True,
        "name": "Google Test User",
        "picture": "https://example.com/avatar.jpg",
    }

    with patch.object(settings, "GOOGLE_CLIENT_ID", "123456789012-testclientid.apps.googleusercontent.com"), \
         patch("google.oauth2.id_token.verify_oauth2_token", return_value=mock_id_info) as mock_verify:
        res_ok = client.post("/api/v1/auth/google", json={"credential": "valid_google_id_token"})
        assert res_ok.status_code == 200, f"Expected 200, got {res_ok.status_code}: {res_ok.text}"
        data = res_ok.json()
        assert data["access_token"]
        assert data["role"] == "CUSTOMER"
        assert data["email"] == test_email
        mock_verify.assert_called_once()
        assert mock_verify.call_args[0][2] == "123456789012-testclientid.apps.googleusercontent.com"

        # Verify user & CustomerProfile created in DB
        db = SessionLocal()
        user = db.query(User).filter(User.email == test_email).first()
        assert user is not None
        assert db.query(CustomerProfile).filter(CustomerProfile.user_id == user.id).first() is not None

        # Verify /auth/me works with returned AgriVision JWT
        me_res = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"})
        assert me_res.status_code == 200
        assert me_res.json()["email"] == test_email
        db.close()
    print("[PASS] /api/v1/auth/google verifies token, creates user/profile, and issues valid AgriVision JWT.")

    # 4. Verify normal email/password login still works (Farmer demo account)
    login_res = client.post("/api/v1/auth/login", json={
        "email": "farmer@agrivision.com",
        "password": "Farmer@123",
    })
    assert login_res.status_code == 200, f"Normal login failed: {login_res.text}"
    assert login_res.json()["role"] == "FARMER"
    print("[PASS] Existing email/password login remains intact.")

if __name__ == "__main__":
    run_tests()
