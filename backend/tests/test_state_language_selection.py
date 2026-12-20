import os
import sys
import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from app.core.security import hash_password
from app.database.database import Base, apply_migrations, engine
from app.database.migrations import run_safe_schema_migrations
from app.database.session import SessionLocal
from app.main import app
from app.models.user import FarmerProfile, User, UserRole, UserVerificationStatus
from app.services.ai_service import ai_service
from app.utils.language_mapping import (
    STATE_LANGUAGE_RULES,
    SUPPORTED_LANGUAGE_CODES,
    get_languages_for_state,
    get_primary_language_for_state,
    resolve_state_rule,
)

Base.metadata.create_all(bind=engine)
apply_migrations()
run_safe_schema_migrations()

client = TestClient(app)


def test_all_indian_states_and_uts_mapping_integrity():
    assert len(STATE_LANGUAGE_RULES) == 36
    states = [r.state for r in STATE_LANGUAGE_RULES]
    assert len(set(states)) == 36
    assert sum(1 for r in STATE_LANGUAGE_RULES if r.kind == "STATE") == 28
    assert sum(1 for r in STATE_LANGUAGE_RULES if r.kind == "UT") == 8

    for rule in STATE_LANGUAGE_RULES:
        assert rule.primary_language in SUPPORTED_LANGUAGE_CODES
        for extra in rule.additional_languages:
            assert extra in SUPPORTED_LANGUAGE_CODES

        opts = get_languages_for_state(rule.state)
        codes = [o["code"] for o in opts]
        assert codes[0] == rule.primary_language
        assert opts[0]["is_recommended"] is True
        assert "hi" in codes
        assert "en" in codes
        assert len(codes) == len(set(codes))

    # Aliases and multi-language states
    assert resolve_state_rule("Orissa").state == "Odisha"
    assert resolve_state_rule("Pondicherry").state == "Puducherry"
    assert resolve_state_rule("Jammu & Kashmir").state == "Jammu and Kashmir"
    assert get_primary_language_for_state("Maharashtra") == "mr"
    assert get_primary_language_for_state("Punjab") == "pa"
    assert get_primary_language_for_state("Tamil Nadu") == "ta"
    goa_codes = [o["code"] for o in get_languages_for_state("Goa")]
    assert goa_codes == ["kok", "hi", "en", "mr"]


def test_language_options_endpoint_and_strict_validation():
    res = client.get("/api/v1/auth/language-options", params={"state": "Tamil Nadu"})
    assert res.status_code == 200
    body = res.json()
    assert body["state"] == "Tamil Nadu"
    assert body["primary_language"] == "ta"
    assert [l["code"] for l in body["languages"]] == ["ta", "hi", "en"]
    assert len(body["states"]) == 36

    # Reject unsupported language codes strictly on registration
    uid = uuid.uuid4().hex[:8]
    bad_reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": f"badlang_{uid}@agrivision.com",
            "password": "Password@123",
            "full_name": "Invalid Lang User",
            "phone_number": f"98{str(int(uid, 16) % 100000000).zfill(8)}",
            "role": "CUSTOMER",
            "state": "Punjab",
            "district": "Ludhiana",
            "preferred_language": "fr",
        },
    )
    assert bad_reg.status_code == 422


def test_registration_defaults_and_manual_override_with_mocked_otp():
    with (
        patch("app.services.registration_otp_service._dispatch_email_otp", return_value=(True, None)),
        patch("app.services.registration_otp_service._dispatch_sms_otp", return_value=(True, None)),
    ):
        # 1. State-based default when preferred_language omitted
        uid1 = uuid.uuid4().hex[:8]
        phone1 = f"97{str(int(uid1, 16) % 100000000).zfill(8)}"
        reg1 = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"punjab_{uid1}@agrivision.com",
                "password": "Password@123",
                "full_name": "Harpreet Singh",
                "phone_number": phone1,
                "role": "CUSTOMER",
                "state": "Punjab",
                "district": "Amritsar",
            },
        )
        assert reg1.status_code == 200, reg1.text

        # 2. Manual user override saved
        uid2 = uuid.uuid4().hex[:8]
        phone2 = f"96{str(int(uid2, 16) % 100000000).zfill(8)}"
        reg2 = client.post(
            "/api/v1/auth/register",
            json={
                "email": f"mh_hi_{uid2}@agrivision.com",
                "password": "Password@123",
                "full_name": "Suresh Patil",
                "phone_number": phone2,
                "role": "CUSTOMER",
                "state": "Maharashtra",
                "district": "Pune",
                "preferred_language": "hi",
            },
        )
        assert reg2.status_code == 200, reg2.text

        db = SessionLocal()
        try:
            u1 = db.query(User).filter(User.email == f"punjab_{uid1}@agrivision.com").first()
            u2 = db.query(User).filter(User.email == f"mh_hi_{uid2}@agrivision.com").first()
            assert u1 is not None and u1.preferred_language == "pa"
            assert u2 is not None and u2.preferred_language == "hi"
        finally:
            db.close()


def test_profile_edit_never_overwrites_saved_preferred_language():
    uid = uuid.uuid4().hex[:8]
    email = f"farmer_lang_{uid}@agrivision.com"
    phone = f"95{str(int(uid, 16) % 100000000).zfill(8)}"

    db = SessionLocal()
    try:
        user = User(
            email=email,
            hashed_password=hash_password("Password@123"),
            full_name="Karthik Subramanian",
            phone_number=phone,
            role=UserRole.FARMER,
            state="Tamil Nadu",
            district="Coimbatore",
            preferred_language="ta",
            is_active=True,
            email_verified=True,
            phone_verified=True,
            verification_status=UserVerificationStatus.VERIFIED,
        )
        db.add(user)
        db.flush()
        db.add(FarmerProfile(user_id=user.id, total_land_area=4.5, irrigation_source="Drip"))
        db.commit()
    finally:
        db.close()

    login_res = client.post("/api/v1/auth/login", json={"email": email, "password": "Password@123"})
    assert login_res.status_code == 200
    assert login_res.json()["preferred_language"] == "ta"
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    # Edit state via /auth/profile WITHOUT changing preferred_language -> must stay "ta"
    upd1 = client.put(
        "/api/v1/auth/profile",
        json={"state": "Karnataka", "district": "Mysuru"},
        headers=headers,
    )
    assert upd1.status_code == 200
    assert upd1.json()["state"] == "Karnataka"
    assert upd1.json()["preferred_language"] == "ta"

    # Edit state via /farmer/profile WITHOUT sending preferred_language -> must stay "ta"
    upd2 = client.put(
        "/api/v1/farmer/profile",
        json={"state": "Kerala", "city": "Palakkad"},
        headers=headers,
    )
    assert upd2.status_code == 200
    assert upd2.json()["state"] == "Kerala"
    assert upd2.json()["preferred_language"] == "ta"

    # Explicit invalid code rejected strictly
    bad_upd = client.put(
        "/api/v1/farmer/profile",
        json={"preferred_language": "invalid_lang"},
        headers=headers,
    )
    assert bad_upd.status_code == 422

    # Explicit valid change saves cleanly
    upd3 = client.put(
        "/api/v1/farmer/profile",
        json={"preferred_language": "ml"},
        headers=headers,
    )
    assert upd3.status_code == 200
    assert upd3.json()["preferred_language"] == "ml"

    me_res = client.get("/api/v1/auth/me", headers=headers)
    assert me_res.status_code == 200
    assert me_res.json()["preferred_language"] == "ml"


def test_ai_agriguide_uses_regional_language():
    uid = uuid.uuid4().hex[:8]
    email = f"guj_user_{uid}@agrivision.com"
    db = SessionLocal()
    try:
        user = User(
            email=email,
            hashed_password=hash_password("Password@123"),
            full_name="Patel Bhai",
            phone_number=f"94{str(int(uid, 16) % 100000000).zfill(8)}",
            role=UserRole.CUSTOMER,
            state="Gujarat",
            district="Anand",
            preferred_language="gu",
            is_active=True,
            email_verified=True,
            phone_verified=True,
            verification_status=UserVerificationStatus.VERIFIED,
        )
        db.add(user)
        db.commit()
    finally:
        db.close()

    login_res = client.post("/api/v1/auth/login", json={"email": email, "password": "Password@123"})
    headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}

    captured = {}

    async def fake_generate_content(**kwargs):
        captured["config"] = kwargs.get("config")
        return SimpleNamespace(text="ખેડૂત ભાઈ, ટામેટાના પાક માટે ટપક સિંચાઈ ઉત્તમ છે.")

    fake_client = MagicMock()
    fake_client.aio.models.generate_content = AsyncMock(side_effect=fake_generate_content)

    with (
        patch("app.core.config.settings.GEMINI_API_KEY", "test-fake-key-for-unit"),
        patch("app.services.ai_service.genai.Client", return_value=fake_client),
    ):
        res = client.post(
            "/api/v1/ai/chat",
            json={"message": "Tomato crop irrigation tips?"},
            headers=headers,
        )

    assert res.status_code == 200
    assert "ટામેટાના" in res.json()["response"]
    assert "Gujarati" in captured["config"].system_instruction
    assert ai_service.normalize_language("pa") == "pa"
    assert ai_service.normalize_language("ta") == "ta"
    assert ai_service.normalize_language("unknown") == "en"


def test_image_and_soil_ai_endpoints_support_language():
    import io
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=(34, 139, 34)).save(buf, format="JPEG")
    img_bytes = buf.getvalue()

    with patch("app.core.config.settings.GEMINI_API_KEY", ""):
        leaf_mr = client.post(
            "/api/v1/ai/analyze-crop-leaf",
            files={"file": ("leaf.jpg", img_bytes, "image/jpeg")},
            data={"crop_hint": "Tomato", "language": "mr"},
        )
        assert leaf_mr.status_code == 200
        body_mr = leaf_mr.json()
        assert body_mr["detected_crop"] == "टोमॅटो"
        assert "करपा" in body_mr["condition_name"]

        leaf_hi = client.post(
            "/api/v1/ai/analyze-crop-leaf",
            files={"file": ("leaf.jpg", img_bytes, "image/jpeg")},
            data={"crop_hint": "Wheat", "language": "hi"},
        )
        assert leaf_hi.status_code == 200
        body_hi = leaf_hi.json()
        assert body_hi["detected_crop"] == "गेहूँ"

        soil_mr = client.post(
            "/api/v1/ai/analyze-soil-photo",
            files={"file": ("soil.jpg", img_bytes, "image/jpeg")},
            data={"language": "mr"},
        )
        assert soil_mr.status_code == 200
        assert "माती" in soil_mr.json()["visual_color_tone"]

        soil_hi = client.post(
            "/api/v1/ai/analyze-soil-photo",
            files={"file": ("soil.jpg", img_bytes, "image/jpeg")},
            data={"language": "hi"},
        )
        assert soil_hi.status_code == 200
        assert "मिट्टी" in soil_hi.json()["visual_color_tone"]


def test_all_14_ui_languages_ai_and_soil_localization():
    import io
    from PIL import Image
    from app.services.image_service import image_service

    ui_langs = ["en", "hi", "mr", "pa", "gu", "bn", "ta", "te", "kn", "ml", "or", "as", "ur", "ne"]
    buf = io.BytesIO()
    Image.new("RGB", (32, 32), color=(90, 70, 50)).save(buf, format="JPEG")
    img_bytes = buf.getvalue()

    en_actions = ai_service.get_suggested_actions("en")
    en_fallback = ai_service.get_agronomy_knowledge_response("How to improve soil?", language="en")
    en_soil = image_service.analyze_soil_image("dummy.jpg", language="en")

    for lc in ui_langs:
        actions = ai_service.get_suggested_actions(lc)
        assert len(actions) == 3
        fallback = ai_service.get_agronomy_knowledge_response("How to improve soil?", language=lc)
        assert fallback.response and fallback.suggested_actions == actions

        soil_res = client.post(
            "/api/v1/ai/analyze-soil-photo",
            files={"file": ("soil.jpg", img_bytes, "image/jpeg")},
            data={"language": lc},
        )
        assert soil_res.status_code == 200
        soil_json = soil_res.json()
        assert soil_json["visual_color_tone"]
        if lc != "en":
            assert actions != en_actions
            assert fallback.response != en_fallback.response
            assert soil_json["visual_color_tone"] != en_soil.visual_color_tone
            assert soil_json["disclaimer"] != en_soil.disclaimer
