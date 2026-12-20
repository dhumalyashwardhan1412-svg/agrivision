from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings

database_url = settings.DATABASE_URL
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)

connect_args = {}
if database_url.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    database_url,
    connect_args=connect_args,
    pool_pre_ping=True
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def apply_migrations():
    try:
        inspector = inspect(engine)
        if "users" in inspector.get_table_names():
            existing_cols = [c["name"] for c in inspector.get_columns("users")]
            bool_true_default = "TRUE" if engine.dialect.name == "postgresql" else "1"
            dt_type = "TIMESTAMP" if engine.dialect.name == "postgresql" else "DATETIME"
            with engine.begin() as conn:
                if "status" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN status VARCHAR(20) DEFAULT 'ACTIVE'"))
                if "warning_count" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN warning_count INTEGER DEFAULT 0"))
                if "suspension_until" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN suspension_until {dt_type}"))
                if "blocked_at" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN blocked_at {dt_type}"))
                if "blocked_reason" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN blocked_reason TEXT"))
                if "preferred_language" not in existing_cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN preferred_language VARCHAR(10) DEFAULT 'en'"))
                if "email_verified" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT {bool_true_default} NOT NULL"))
                if "phone_verified" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN phone_verified BOOLEAN DEFAULT {bool_true_default} NOT NULL"))
                if "email_verified_at" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN email_verified_at {dt_type}"))
                if "phone_verified_at" not in existing_cols:
                    conn.execute(text(f"ALTER TABLE users ADD COLUMN phone_verified_at {dt_type}"))
    except Exception as e:
        print(f"Migration check: {e}")
