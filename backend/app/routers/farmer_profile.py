import io
import os
from typing import Optional
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.farm import Farm
from app.models.user import FarmerProfile, User, UserRole
from app.schemas.farmer_profile import (
    FarmerProfileSettingsResponse,
    FarmerProfileSettingsUpdate,
    FarmerUploadResponse,
)
from app.services.image_service import ImageService
from app.utils.language_mapping import normalize_supported_language

router = APIRouter(prefix="/farmer/profile", tags=["Farmer Profile & Payment Settings"])

MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_PIL_FORMATS = {"PNG", "JPEG", "WEBP"}
PIL_FORMAT_TO_EXT = {"PNG": ".png", "JPEG": ".jpg", "WEBP": ".webp"}


def _require_farmer_user(current_user: User, db: Session) -> tuple[User, FarmerProfile]:
    """Ensures only the authenticated farmer owner can access or edit their farmer profile."""
    if current_user.role != UserRole.FARMER:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only farmer accounts can access or modify farmer profile and payment settings.",
        )

    profile = current_user.farmer_profile
    if not profile:
        profile = FarmerProfile(
            user_id=current_user.id,
            total_land_area=0.0,
            farming_experience_years=0,
        )
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return current_user, profile


def _primary_farm(db: Session, farmer_profile_id: int) -> Optional[Farm]:
    return (
        db.query(Farm)
        .filter(Farm.farmer_id == farmer_profile_id)
        .order_by(Farm.id.asc())
        .first()
    )


def _delete_local_upload_if_unused(db: Session, url: Optional[str], current_profile_id: int, current_user_id: int) -> None:
    """Safely removes a replaced/deleted local /uploads/* file from UPLOAD_DIR without deleting external URLs."""
    if not url or not url.startswith("/uploads/") or os.getenv("VERCEL"):
        return

    filename = os.path.basename(url.strip())
    if not filename:
        return

    still_referenced_qr = (
        db.query(FarmerProfile)
        .filter(FarmerProfile.id != current_profile_id, FarmerProfile.upi_qr_url == url)
        .first()
    )
    still_referenced_avatar = (
        db.query(User)
        .filter(User.id != current_user_id, User.avatar_url == url)
        .first()
    )
    if still_referenced_qr or still_referenced_avatar:
        return

    upload_root = os.path.abspath(settings.UPLOAD_DIR)
    target_path = os.path.abspath(os.path.join(upload_root, filename))
    if target_path.startswith(upload_root + os.sep) and os.path.isfile(target_path):
        try:
            os.remove(target_path)
        except OSError:
            pass


def _build_profile_response(user: User, profile: FarmerProfile, farm: Optional[Farm]) -> FarmerProfileSettingsResponse:
    first_name = (user.full_name or "My").strip().split()[0]
    derived_farm_name = profile.farm_name or (farm.name if farm else f"{first_name}'s Farm")
    derived_farm_location = (
        profile.farm_location
        or (farm.location_name if farm else None)
        or (f"{user.district}, {user.state}".strip(", ") if (user.district or user.state) else None)
    )
    derived_area = profile.total_land_area if profile.total_land_area is not None else (farm.total_area_acres if farm else 0.0)

    return FarmerProfileSettingsResponse(
        user_id=user.id,
        farmer_profile_id=profile.id,
        farm_id=farm.id if farm else None,
        full_name=user.full_name,
        email=user.email,
        phone_number=user.phone_number,
        avatar_url=user.avatar_url,
        preferred_language=normalize_supported_language(user.preferred_language, default="en"),
        farm_name=derived_farm_name,
        farm_location=derived_farm_location,
        total_land_area=float(derived_area or 0.0),
        primary_crops=profile.primary_crops,
        irrigation_source=profile.irrigation_source or (farm.irrigation_system if farm else None),
        farming_experience_years=int(profile.farming_experience_years or 0),
        organic_certified=bool(profile.organic_certified),
        kisan_credit_card=bool(profile.kisan_credit_card),
        village=user.village or (farm.village if farm else None),
        city=user.city or user.district,
        district=user.district or (farm.district if farm else None),
        state=user.state or (farm.state if farm else None),
        pincode=user.pincode,
        address=user.address,
        upi_id=profile.upi_id,
        upi_qr_url=profile.upi_qr_url,
        bank_account_holder=profile.bank_account_holder,
        bank_name=profile.bank_name,
        bank_account_number=profile.bank_account_number,
        bank_ifsc_code=profile.bank_ifsc_code,
    )


async def _read_and_validate_image(file: UploadFile, label: str) -> tuple[bytes, str]:
    contents = await file.read()
    if not contents:
        raise HTTPException(status_code=400, detail=f"Uploaded {label} file is empty.")
    if len(contents) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail=f"{label} image size exceeds 5 MB limit.")

    try:
        with Image.open(io.BytesIO(contents)) as img:
            img_format = (img.format or "").upper()
            img.verify()
    except (UnidentifiedImageError, Exception):
        raise HTTPException(
            status_code=400,
            detail=f"Invalid {label} image file. Please upload a valid PNG, JPG, or WEBP image.",
        )

    if img_format not in ALLOWED_PIL_FORMATS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported {label} image format '{img_format or 'unknown'}'. Allowed formats: PNG, JPG, WEBP.",
        )

    safe_ext = PIL_FORMAT_TO_EXT[img_format]
    safe_filename = f"upload{safe_ext}"
    return contents, safe_filename


@router.get("", response_model=FarmerProfileSettingsResponse)
def get_my_farmer_profile(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    farm = _primary_farm(db, profile.id)
    return _build_profile_response(user, profile, farm)


@router.put("", response_model=FarmerProfileSettingsResponse)
def update_my_farmer_profile(
    payload: FarmerProfileSettingsUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    updates = payload.model_dump(exclude_unset=True)

    # Personal Info
    if "full_name" in updates and updates["full_name"] is not None:
        user.full_name = updates["full_name"]
    if "preferred_language" in updates and updates["preferred_language"] is not None:
        user.preferred_language = updates["preferred_language"]

    if "phone_number" in updates and updates["phone_number"] is not None:
        new_phone = updates["phone_number"]
        if new_phone != (user.phone_number or "").strip():
            digits = "".join(ch for ch in new_phone if ch.isdigit())[-10:]
            other_farmers = (
                db.query(User)
                .filter(User.role == UserRole.FARMER, User.id != user.id, User.phone_number.isnot(None))
                .all()
            )
            conflict = any(
                (other.phone_number or "").strip() == new_phone
                or (digits and "".join(ch for ch in (other.phone_number or "") if ch.isdigit())[-10:] == digits)
                for other in other_farmers
            )
            if conflict:
                raise HTTPException(
                    status_code=400,
                    detail="Another farmer account is already registered with this phone number.",
                )
        user.phone_number = new_phone

    # Address Info
    for field in ("village", "city", "district", "state", "pincode", "address"):
        if field in updates:
            val = updates[field]
            setattr(user, field, val.strip() if isinstance(val, str) and val.strip() else None)

    # Keep district in sync if city provided and district omitted
    if user.city and not user.district:
        user.district = user.city

    # Farm Info
    for field in (
        "farm_name",
        "farm_location",
        "primary_crops",
        "irrigation_source",
    ):
        if field in updates:
            val = updates[field]
            setattr(profile, field, val.strip() if isinstance(val, str) and val.strip() else None)

    if "total_land_area" in updates and updates["total_land_area"] is not None:
        profile.total_land_area = float(updates["total_land_area"])
    if "farming_experience_years" in updates and updates["farming_experience_years"] is not None:
        profile.farming_experience_years = int(updates["farming_experience_years"])
    if "organic_certified" in updates and updates["organic_certified"] is not None:
        profile.organic_certified = bool(updates["organic_certified"])
    if "kisan_credit_card" in updates and updates["kisan_credit_card"] is not None:
        profile.kisan_credit_card = bool(updates["kisan_credit_card"])

    # Payment Info
    for field in ("upi_id", "bank_account_holder", "bank_name", "bank_account_number", "bank_ifsc_code"):
        if field in updates:
            val = updates[field]
            setattr(profile, field, val.strip() if isinstance(val, str) and val.strip() else None)

    # Keep primary Farm entity in sync so FarmerDashboard & FarmManagement reflect updates
    farm = _primary_farm(db, profile.id)
    if farm:
        if profile.farm_name:
            farm.name = profile.farm_name
        if profile.farm_location:
            farm.location_name = profile.farm_location
        if user.village is not None:
            farm.village = user.village
        if user.district:
            farm.district = user.district
        if user.state:
            farm.state = user.state
        if profile.total_land_area and profile.total_land_area > 0:
            farm.total_area_acres = profile.total_land_area
        if profile.irrigation_source:
            farm.irrigation_system = profile.irrigation_source

    db.commit()
    db.refresh(user)
    db.refresh(profile)
    if farm:
        db.refresh(farm)
    return _build_profile_response(user, profile, farm)


@router.post("/photo", response_model=FarmerUploadResponse)
async def upload_farmer_profile_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    contents, safe_filename = await _read_and_validate_image(file, "profile photo")

    old_avatar = user.avatar_url
    stored_url = ImageService.save_upload_file(contents, safe_filename)
    user.avatar_url = stored_url
    db.commit()
    db.refresh(user)

    if old_avatar and old_avatar != stored_url:
        _delete_local_upload_if_unused(db, old_avatar, profile.id, user.id)

    farm = _primary_farm(db, profile.id)
    return FarmerUploadResponse(
        message="Profile photo updated successfully.",
        url=stored_url,
        profile=_build_profile_response(user, profile, farm),
    )


@router.delete("/photo", response_model=FarmerUploadResponse)
def delete_farmer_profile_photo(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    old_avatar = user.avatar_url
    user.avatar_url = None
    db.commit()
    db.refresh(user)

    _delete_local_upload_if_unused(db, old_avatar, profile.id, user.id)
    farm = _primary_farm(db, profile.id)
    return FarmerUploadResponse(
        message="Profile photo removed.",
        url=None,
        profile=_build_profile_response(user, profile, farm),
    )


@router.post("/upi-qr", response_model=FarmerUploadResponse)
async def upload_farmer_upi_qr(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    contents, safe_filename = await _read_and_validate_image(file, "UPI QR code")

    old_qr = profile.upi_qr_url
    stored_url = ImageService.save_upload_file(contents, safe_filename)
    profile.upi_qr_url = stored_url
    db.commit()
    db.refresh(profile)

    if old_qr and old_qr != stored_url:
        _delete_local_upload_if_unused(db, old_qr, profile.id, user.id)

    farm = _primary_farm(db, profile.id)
    return FarmerUploadResponse(
        message="UPI QR code uploaded successfully.",
        url=stored_url,
        profile=_build_profile_response(user, profile, farm),
    )


@router.delete("/upi-qr", response_model=FarmerUploadResponse)
def delete_farmer_upi_qr(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user, profile = _require_farmer_user(current_user, db)
    old_qr = profile.upi_qr_url
    profile.upi_qr_url = None
    db.commit()
    db.refresh(profile)

    _delete_local_upload_if_unused(db, old_qr, profile.id, user.id)
    farm = _primary_farm(db, profile.id)
    return FarmerUploadResponse(
        message="UPI QR code removed successfully.",
        url=None,
        profile=_build_profile_response(user, profile, farm),
    )
