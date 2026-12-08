import re
from typing import Optional
from pydantic import BaseModel, Field, field_validator
from app.utils.language_mapping import resolve_state_rule, validate_language_code


UPI_REGEX = re.compile(r"^[a-zA-Z0-9.\-_]{2,256}@[a-zA-Z][a-zA-Z0-9.\-]{1,64}$")
PINCODE_REGEX = re.compile(r"^\d{6}$")
IFSC_REGEX = re.compile(r"^[A-Z]{4}0[A-Z0-9]{6}$")
BANK_ACC_REGEX = re.compile(r"^\d{9,18}$")
PHONE_REGEX = re.compile(r"^\+?[0-9\s\-()]{10,18}$")


def _clean_optional_str(value: Optional[str]) -> Optional[str]:
    if value is None:
        return None
    stripped = value.strip()
    return stripped if stripped else None


class FarmerProfileSettingsResponse(BaseModel):
    user_id: int
    farmer_profile_id: int
    farm_id: Optional[int] = None

    # Personal Information
    full_name: str
    email: str
    phone_number: Optional[str] = None
    avatar_url: Optional[str] = None
    preferred_language: str = "en"

    # Farm Information
    farm_name: Optional[str] = None
    farm_location: Optional[str] = None
    total_land_area: float = 0.0
    primary_crops: Optional[str] = None
    irrigation_source: Optional[str] = None
    farming_experience_years: int = 0
    organic_certified: bool = False
    kisan_credit_card: bool = False

    # Address Information
    village: Optional[str] = None
    city: Optional[str] = None
    district: Optional[str] = None
    state: Optional[str] = None
    pincode: Optional[str] = None
    address: Optional[str] = None

    # Payment Information
    upi_id: Optional[str] = None
    upi_qr_url: Optional[str] = None
    bank_account_holder: Optional[str] = None
    bank_name: Optional[str] = None
    bank_account_number: Optional[str] = None
    bank_ifsc_code: Optional[str] = None


class FarmerProfileSettingsUpdate(BaseModel):
    # Personal Information
    full_name: Optional[str] = Field(default=None, max_length=255)
    phone_number: Optional[str] = Field(default=None, max_length=50)
    preferred_language: Optional[str] = Field(default=None, max_length=10)

    # Farm Information
    farm_name: Optional[str] = Field(default=None, max_length=255)
    farm_location: Optional[str] = Field(default=None, max_length=255)
    total_land_area: Optional[float] = Field(default=None, ge=0.0, le=10000.0)
    primary_crops: Optional[str] = Field(default=None, max_length=500)
    irrigation_source: Optional[str] = Field(default=None, max_length=200)
    farming_experience_years: Optional[int] = Field(default=None, ge=0, le=90)
    organic_certified: Optional[bool] = None
    kisan_credit_card: Optional[bool] = None

    # Address Information
    village: Optional[str] = Field(default=None, max_length=120)
    city: Optional[str] = Field(default=None, max_length=120)
    district: Optional[str] = Field(default=None, max_length=100)
    state: Optional[str] = Field(default=None, max_length=100)
    pincode: Optional[str] = Field(default=None, max_length=20)
    address: Optional[str] = Field(default=None, max_length=500)

    # Payment Information
    upi_id: Optional[str] = Field(default=None, max_length=120)
    bank_account_holder: Optional[str] = Field(default=None, max_length=255)
    bank_name: Optional[str] = Field(default=None, max_length=255)
    bank_account_number: Optional[str] = Field(default=None, max_length=100)
    bank_ifsc_code: Optional[str] = Field(default=None, max_length=30)

    @field_validator("preferred_language")
    @classmethod
    def validate_preferred_language(cls, v: Optional[str]) -> Optional[str]:
        return validate_language_code(v)

    @field_validator("state")
    @classmethod
    def validate_state(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        canonical = resolve_state_rule(cleaned)
        return canonical.state if canonical else cleaned

    @field_validator("full_name")
    @classmethod
    def validate_full_name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Full name must be at least 2 characters long.")
        return cleaned

    @field_validator("phone_number")
    @classmethod
    def validate_phone(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        digits = "".join(ch for ch in cleaned if ch.isdigit())
        if not PHONE_REGEX.match(cleaned) or len(digits) < 10:
            raise ValueError("Please enter a valid 10-digit phone number.")
        return cleaned

    @field_validator("pincode")
    @classmethod
    def validate_pincode(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        if not PINCODE_REGEX.match(cleaned):
            raise ValueError("Pincode must be exactly 6 digits.")
        return cleaned

    @field_validator("upi_id")
    @classmethod
    def validate_upi_id(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        if not UPI_REGEX.match(cleaned):
            raise ValueError("Invalid UPI ID format. Example: ramesh.patil@oksbi")
        return cleaned.lower()

    @field_validator("bank_account_number")
    @classmethod
    def validate_bank_account(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        compact = cleaned.replace(" ", "")
        if not BANK_ACC_REGEX.match(compact):
            raise ValueError("Bank account number must contain 9 to 18 digits.")
        return compact

    @field_validator("bank_ifsc_code")
    @classmethod
    def validate_ifsc(cls, v: Optional[str]) -> Optional[str]:
        cleaned = _clean_optional_str(v)
        if cleaned is None:
            return None
        normalized = cleaned.replace(" ", "").upper()
        if not IFSC_REGEX.match(normalized):
            raise ValueError("Invalid IFSC code format. Example: SBIN0001234")
        return normalized


class FarmerUploadResponse(BaseModel):
    message: str
    url: Optional[str] = None
    profile: FarmerProfileSettingsResponse
