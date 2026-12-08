import os
from typing import List, Union
import json

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


LOCAL_DEV_ENVS = {"development", "dev", "local"}
ALLOWED_TEST_MOCK_ENVS = LOCAL_DEV_ENVS | {"test", "testing"}
RESTRICTED_DEPLOYMENT_ENVS = {"production", "prod", "staging", "stage"}


def is_vercel_deployment() -> bool:
    """Returns True when running in a Vercel deployment runtime."""
    return bool((os.getenv("VERCEL") or "").strip() or (os.getenv("VERCEL_ENV") or "").strip())


def is_restricted_mock_env(app_env: str) -> bool:
    """
    Returns True in production, staging, Vercel deployments, or any environment
    outside explicit local development/testing modes.
    """
    if is_vercel_deployment():
        return True
    normalized = (app_env or "").strip().lower()
    if normalized in RESTRICTED_DEPLOYMENT_ENVS:
        return True
    return normalized not in ALLOWED_TEST_MOCK_ENVS


def is_local_dev_env(app_env: str) -> bool:
    """Returns True only for explicit local development environments outside Vercel."""
    if is_vercel_deployment():
        return False
    return (app_env or "").strip().lower() in LOCAL_DEV_ENVS


class Settings(BaseSettings):
    # PROJECT
    PROJECT_NAME: str = "AgriVision - Smart Agriculture Platform"
    API_V1_STR: str = "/api/v1"
    APP_ENV: str = "development"

    # SECURITY / JWT
    SECRET_KEY: str = Field(min_length=32)
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24

    # DATABASE
    DATABASE_URL: str = "sqlite:///./agrivision.db"

    # AI CONFIGURATION
    GEMINI_API_KEY: str = ""
    GROQ_API_KEY: str = ""

    # GOOGLE OAUTH
    GOOGLE_CLIENT_ID: str = ""

    # EMAIL / PASSWORD RESET / EMAIL OTP (smtp | resend | mock [local dev only])
    EMAIL_PROVIDER: str = "smtp"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_EMAIL: str = ""
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM_NAME: str = "AgriVision"
    RESEND_API_KEY: str = ""
    RESEND_FROM_EMAIL: str = ""
    EMAILS_FROM_EMAIL: str = "noreply@agrivision.com"
    EMAILS_FROM_NAME: str = "AgriVision Support"

    # SMS / OTP
    SMS_PROVIDER: str = "mock"
    DEV_MOCK_OTP_TOKEN: str = ""
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_FROM_NUMBER: str = ""
    MSG91_AUTH_KEY: str = ""
    MSG91_TEMPLATE_ID: str = ""
    MSG91_SENDER_ID: str = "AGRIVS"
    FAST2SMS_API_KEY: str = ""
    FAST2SMS_ROUTE: str = "q"
    FAST2SMS_SENDER_ID: str = ""
    FAST2SMS_MESSAGE_ID: str = ""
    FAST2SMS_OTP_ID: str = ""

    OTP_EXPIRE_MINUTES: int = 5
    OTP_MAX_ATTEMPTS: int = 5
    OTP_RESEND_COOLDOWN_SECONDS: int = 60
    OTP_RATE_LIMIT_PER_HOUR: int = 5
    OTP_SECRET_KEY: str = Field(min_length=32)
    REQUIRE_PHONE_VERIFICATION: bool = False  # Temporarily disabled - SMS delivery issues

    # CORS
    BACKEND_CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    # UPLOADS
    UPLOAD_DIR: str = "uploads"

    # APPLICATION MODE & PAYMENTS
    DEMO_MODE: bool = True
    ENABLE_TEST_PAYMENTS: bool = True

    # ENVIRONMENT CONFIGURATION
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore",
    )

    # CORS VALIDATOR
    @field_validator("BACKEND_CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(
        cls,
        value: Union[str, List[str]],
    ) -> List[str]:
        if isinstance(value, list):
            return value

        if isinstance(value, str):
            value = value.strip()

            if not value:
                return []

            if value.startswith("["):
                try:
                    parsed = json.loads(value)
                    if isinstance(parsed, list):
                        return [
                            str(origin).strip()
                            for origin in parsed
                            if str(origin).strip()
                        ]
                except json.JSONDecodeError:
                    pass

            return [
                origin.strip()
                for origin in value.split(",")
                if origin.strip()
            ]

        return []

    @model_validator(mode="after")
    def validate_mock_sms_restrictions(self) -> "Settings":
        provider = (self.SMS_PROVIDER or "").strip().lower()
        if provider in {"mock", "console"} and is_restricted_mock_env(self.APP_ENV):
            raise ValueError(
                f"SMS_PROVIDER='{provider}' is blocked in production, staging, and Vercel deployments."
            )
        return self


settings = Settings()