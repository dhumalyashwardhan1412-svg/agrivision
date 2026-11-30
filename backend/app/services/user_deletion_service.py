from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.models.ai_analysis import AIAnalysis
from app.models.audit_log import AuditLog
from app.models.dealer_discount import DealerDiscount
from app.models.equipment import EquipmentRental
from app.models.farm import Farm, LandParcel
from app.models.listing import CropListing
from app.models.offer import Offer, OfferNegotiation
from app.models.offline_sync import OfflineSyncRecord
from app.models.order import Order, OrderItem
from app.models.requirement import BuyerRequirement
from app.models.review import TransactionReview
from app.models.scheme import SavedScheme
from app.models.shop import Shop, ShopProduct
from app.models.user import (
    DualRegistrationOTP,
    ModerationAction,
    PasswordResetToken,
    RegistrationVerificationSession,
    User,
    UserReport,
    UserRole,
)
from app.services.audit_service import log_audit_event


def permanently_delete_user_account(
    db: Session,
    target_user: User,
    actor_admin: User,
    ip_address: Optional[str] = None,
) -> dict:
    """
    Atomically deletes a single non-admin User account and all records strictly owned
    by that User.id, preserving shared system data and sibling multi-role accounts.
    Records an ACCOUNT_DELETED AuditLog event inside the same transaction.
    """
    if target_user.id == actor_admin.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot delete your own administrator account.",
        )

    if target_user.role == UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Protected administrator accounts cannot be deleted.",
        )

    deleted_user_id = target_user.id
    deleted_role = (
        target_user.role.value if hasattr(target_user.role, "value") else str(target_user.role)
    )
    deleted_state = target_user.state
    deleted_district = target_user.district

    try:
        # Preserve historical audit entries while clearing FK references to the deleted user
        db.query(AuditLog).filter(AuditLog.user_id == deleted_user_id).update(
            {AuditLog.user_id: None}, synchronize_session=False
        )
        db.query(User).filter(User.verified_by_id == deleted_user_id).update(
            {User.verified_by_id: None}, synchronize_session=False
        )
        db.query(UserReport).filter(UserReport.admin_id == deleted_user_id).update(
            {UserReport.admin_id: None}, synchronize_session=False
        )

        # Direct user-scoped authentication, OTP, AI, report, sync, and moderation records
        db.query(PasswordResetToken).filter(PasswordResetToken.user_id == deleted_user_id).delete(
            synchronize_session=False
        )
        db.query(RegistrationVerificationSession).filter(
            RegistrationVerificationSession.user_id == deleted_user_id
        ).delete(synchronize_session=False)
        db.query(DualRegistrationOTP).filter(DualRegistrationOTP.user_id == deleted_user_id).delete(
            synchronize_session=False
        )
        db.query(OfflineSyncRecord).filter(OfflineSyncRecord.user_id == deleted_user_id).delete(
            synchronize_session=False
        )
        db.query(AIAnalysis).filter(AIAnalysis.user_id == deleted_user_id).delete(
            synchronize_session=False
        )
        db.query(UserReport).filter(
            or_(
                UserReport.reporter_id == deleted_user_id,
                UserReport.reported_user_id == deleted_user_id,
            )
        ).delete(synchronize_session=False)
        db.query(ModerationAction).filter(
            or_(
                ModerationAction.user_id == deleted_user_id,
                ModerationAction.admin_id == deleted_user_id,
            )
        ).delete(synchronize_session=False)

        offer_ids: set[int] = set()
        order_ids: set[int] = set()
        shop_ids: list[int] = []
        listing_ids: list[int] = []
        farm_ids: list[int] = []
        req_ids: list[int] = []

        if target_user.farmer_profile:
            fp_id = target_user.farmer_profile.id
            farm_ids = [
                fid for (fid,) in db.query(Farm.id).filter(Farm.farmer_id == fp_id).all()
            ]
            listing_ids = [
                lid
                for (lid,) in db.query(CropListing.id).filter(CropListing.farmer_id == fp_id).all()
            ]
            offer_ids.update(
                oid for (oid,) in db.query(Offer.id).filter(Offer.farmer_id == fp_id).all()
            )
            order_ids.update(
                oid for (oid,) in db.query(Order.id).filter(Order.farmer_id == fp_id).all()
            )

            db.query(SavedScheme).filter(SavedScheme.farmer_id == fp_id).delete(
                synchronize_session=False
            )
            db.query(EquipmentRental).filter(EquipmentRental.farmer_id == fp_id).delete(
                synchronize_session=False
            )
            if farm_ids:
                db.query(LandParcel).filter(LandParcel.farm_id.in_(farm_ids)).delete(
                    synchronize_session=False
                )
            if listing_ids:
                # Preserve other customers' historical orders while unlinking removed listings
                db.query(OrderItem).filter(OrderItem.listing_id.in_(listing_ids)).update(
                    {OrderItem.listing_id: None}, synchronize_session=False
                )
                db.query(Offer).filter(Offer.listing_id.in_(listing_ids)).update(
                    {Offer.listing_id: None}, synchronize_session=False
                )

        if target_user.customer_profile:
            cp_id = target_user.customer_profile.id
            req_ids = [
                rid
                for (rid,) in db.query(BuyerRequirement.id)
                .filter(BuyerRequirement.buyer_id == cp_id)
                .all()
            ]
            offer_filter = Offer.buyer_id == cp_id
            if req_ids:
                offer_filter = or_(offer_filter, Offer.requirement_id.in_(req_ids))
            offer_ids.update(oid for (oid,) in db.query(Offer.id).filter(offer_filter).all())
            order_ids.update(
                oid for (oid,) in db.query(Order.id).filter(Order.customer_id == cp_id).all()
            )

        if target_user.shopkeeper_profile:
            sp_id = target_user.shopkeeper_profile.id
            shop_ids = [
                sid for (sid,) in db.query(Shop.id).filter(Shop.owner_id == sp_id).all()
            ]
            if shop_ids:
                product_ids = [
                    pid
                    for (pid,) in db.query(ShopProduct.id)
                    .filter(ShopProduct.shop_id.in_(shop_ids))
                    .all()
                ]
                discount_cond = DealerDiscount.shop_id.in_(shop_ids)
                if product_ids:
                    discount_cond = or_(discount_cond, DealerDiscount.product_id.in_(product_ids))
                db.query(DealerDiscount).filter(discount_cond).delete(synchronize_session=False)

        # Clean TransactionReview rows referencing this user or entities about to be removed
        tr_conditions = [
            TransactionReview.reviewer_id == deleted_user_id,
            TransactionReview.target_user_id == deleted_user_id,
        ]
        if offer_ids:
            tr_conditions.append(TransactionReview.offer_id.in_(list(offer_ids)))
        if order_ids:
            tr_conditions.append(TransactionReview.order_id.in_(list(order_ids)))
        if shop_ids:
            tr_conditions.append(TransactionReview.shop_id.in_(shop_ids))
        db.query(TransactionReview).filter(or_(*tr_conditions)).delete(synchronize_session=False)

        # Clean OfferNegotiations & Offers
        neg_conditions = [OfferNegotiation.sender_user_id == deleted_user_id]
        if offer_ids:
            neg_conditions.append(OfferNegotiation.offer_id.in_(list(offer_ids)))
        db.query(OfferNegotiation).filter(or_(*neg_conditions)).delete(synchronize_session=False)

        if offer_ids:
            db.query(Offer).filter(Offer.id.in_(list(offer_ids))).delete(synchronize_session=False)
        if req_ids:
            db.query(BuyerRequirement).filter(BuyerRequirement.id.in_(req_ids)).delete(
                synchronize_session=False
            )

        # Delete the User ORM object (cascades profiles, farms, shops, products, rentals, orders, listings, notifications, reviews)
        db.delete(target_user)
        db.flush()

        # Record permanent deletion inside the exact same transaction (no secrets/passwords/OTPs logged)
        log_audit_event(
            db=db,
            action="ACCOUNT_DELETED",
            target_type="User",
            user_id=actor_admin.id,
            target_id=deleted_user_id,
            before_state={
                "deleted_user_id": deleted_user_id,
                "deleted_role": deleted_role,
                "state": deleted_state,
                "district": deleted_district,
            },
            details={
                "deleted_user_id": deleted_user_id,
                "deleted_role": deleted_role,
                "deleted_by_admin_id": actor_admin.id,
                "action": "ACCOUNT_DELETED",
            },
            ip_address=ip_address,
            commit=False,
        )

        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise

    return {
        "success": True,
        "deleted_user_id": deleted_user_id,
        "deleted_role": deleted_role,
        "message": f"{deleted_role} account #{deleted_user_id} permanently deleted.",
    }
