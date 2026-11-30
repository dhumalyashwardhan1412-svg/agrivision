import os
import sys

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import app.models  # noqa: F401
from app.core.security import hash_password, verify_password
from app.database.database import Base
from app.models.crop import Crop, CropRequirement
from app.models.equipment import Equipment
from app.models.market import MarketPrice
from app.models.scheme import GovernmentScheme
from app.models.user import User, UserRole
from app.utils import seed_data


def _setup_isolated_seed_db(tmp_path):
    db_path = tmp_path / "seed_test.db"
    test_engine = create_engine(f"sqlite:///{db_path}", connect_args={"check_same_thread": False})
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=test_engine)
    Base.metadata.create_all(bind=test_engine)
    return test_engine, TestingSession


def test_seed_database_is_idempotent_on_repeated_calls(tmp_path, monkeypatch):
    test_engine, TestingSession = _setup_isolated_seed_db(tmp_path)
    monkeypatch.setattr(seed_data, "engine", test_engine)
    monkeypatch.setattr(seed_data, "SessionLocal", TestingSession)
    monkeypatch.setattr(seed_data, "run_safe_schema_migrations", lambda: None)

    seed_data.seed_database()

    db = TestingSession()
    try:
        counts_1 = {
            "users": db.query(User).count(),
            "admins": db.query(User).filter(User.role == UserRole.ADMIN).count(),
            "crops": db.query(Crop).count(),
            "crop_reqs": db.query(CropRequirement).count(),
            "markets": db.query(MarketPrice).count(),
            "equipment": db.query(Equipment).count(),
            "schemes": db.query(GovernmentScheme).count(),
        }
        assert counts_1 == {
            "users": 4,
            "admins": 1,
            "crops": 10,
            "crop_reqs": 10,
            "markets": 14,
            "equipment": 5,
            "schemes": 8,
        }
    finally:
        db.close()

    # Running a second time must not duplicate records or overwrite Admin password
    seed_data.seed_database()

    db = TestingSession()
    try:
        counts_2 = {
            "users": db.query(User).count(),
            "admins": db.query(User).filter(User.role == UserRole.ADMIN).count(),
            "crops": db.query(Crop).count(),
            "crop_reqs": db.query(CropRequirement).count(),
            "markets": db.query(MarketPrice).count(),
            "equipment": db.query(Equipment).count(),
            "schemes": db.query(GovernmentScheme).count(),
        }
        assert counts_2 == counts_1
    finally:
        db.close()
        test_engine.dispose()


def test_seed_skips_existing_admin_and_preserves_users_after_non_admin_reset(tmp_path, monkeypatch):
    """Simulates a DB where non-admin demo accounts were reset while Admin + catalog remain."""
    test_engine, TestingSession = _setup_isolated_seed_db(tmp_path)
    monkeypatch.setattr(seed_data, "engine", test_engine)
    monkeypatch.setattr(seed_data, "SessionLocal", TestingSession)
    monkeypatch.setattr(seed_data, "run_safe_schema_migrations", lambda: None)

    custom_hash = hash_password("CustomAdminPass@999")
    db = TestingSession()
    try:
        db.add(
            User(
                email="admin@agrivision.com",
                hashed_password=custom_hash,
                full_name="Preserved Admin Name",
                phone_number="+91 99000 11223",
                role=UserRole.ADMIN,
                email_verified=True,
                phone_verified=True,
                is_active=True,
            )
        )
        db.commit()
    finally:
        db.close()

    # Must not raise IntegrityError, must preserve custom Admin password & full_name,
    # must not re-create deleted demo farmer/customer/shopkeeper, and must ensure system catalog exists.
    seed_data.seed_database()
    seed_data.seed_database()

    db = TestingSession()
    try:
        all_users = db.query(User).all()
        assert len(all_users) == 1
        adm = all_users[0]
        assert adm.email == "admin@agrivision.com"
        assert adm.role == UserRole.ADMIN
        assert adm.full_name == "Preserved Admin Name"
        assert adm.hashed_password == custom_hash
        assert verify_password("CustomAdminPass@999", adm.hashed_password)
        assert db.query(Crop).count() == 10
        assert db.query(MarketPrice).count() == 14
        assert db.query(Equipment).count() == 5
        assert db.query(GovernmentScheme).count() == 8
    finally:
        db.close()
        test_engine.dispose()
