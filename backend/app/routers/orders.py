import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.dependencies import get_current_user
from app.database.session import get_db
from app.models.listing import CropListing
from app.models.notification import Notification
from app.models.order import Order, OrderItem, OrderStatus
from app.models.user import CustomerProfile, FarmerProfile, User, UserRole
from app.schemas.order import (
    OrderCreate,
    OrderItemResponse,
    OrderPaymentDetailsResponse,
    OrderPaymentItemSummary,
    OrderResponse,
    OrderStatusUpdate,
    TestPaymentActionRequest,
    TestPaymentActionResponse,
)

router = APIRouter(prefix="/orders", tags=["Orders & Commerce"])


def _is_cod_method(payment_method: Optional[str]) -> bool:
    normalized = (payment_method or "").strip().upper()
    return normalized in {"COD", "CASH ON DELIVERY"}


def _is_upi_method(payment_method: Optional[str]) -> bool:
    normalized = (payment_method or "").strip().upper()
    return "UPI" in normalized


def _ensure_customer_id(db: Session, current_user: User) -> int:
    if current_user.role not in (UserRole.CUSTOMER, UserRole.ADMIN):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only buyer accounts can place marketplace produce orders.",
        )
    if current_user.customer_profile:
        return current_user.customer_profile.id
    if current_user.role == UserRole.CUSTOMER:
        profile = CustomerProfile(user_id=current_user.id)
        db.add(profile)
        db.flush()
        return profile.id
    # Fallback for Admin test accounts
    first_cust = db.query(CustomerProfile).first()
    return first_cust.id if first_cust else 1


def _authorize_order_access(order: Order, current_user: User) -> None:
    if current_user.role == UserRole.ADMIN:
        return
    if (
        current_user.role == UserRole.CUSTOMER
        and current_user.customer_profile
        and order.customer_id == current_user.customer_profile.id
    ):
        return
    if (
        current_user.role == UserRole.FARMER
        and current_user.farmer_profile
        and order.farmer_id == current_user.farmer_profile.id
    ):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="You are not authorized to access this order.",
    )


def _authorize_buyer_payment_action(order: Order, current_user: User) -> None:
    if current_user.role == UserRole.ADMIN:
        return
    if (
        current_user.role == UserRole.CUSTOMER
        and current_user.customer_profile
        and order.customer_id == current_user.customer_profile.id
    ):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Only the buyer who placed this order can manage its payment.",
    )


def _serialize_order(order: Order) -> OrderResponse:
    item_responses = []
    for it in order.items:
        item_resp = OrderItemResponse.model_validate(it)
        if it.listing:
            item_resp.crop_name = it.listing.crop_name
            item_resp.image_url = it.listing.image_url
        else:
            item_resp.crop_name = it.item_title
        item_responses.append(item_resp)

    resp = OrderResponse.model_validate(order)
    resp.items = item_responses
    if order.customer and order.customer.user:
        resp.customer_name = order.customer.user.full_name
    if order.farmer and order.farmer.user:
        resp.farmer_name = order.farmer.user.full_name
    return resp


def _restore_order_inventory(db: Session, order: Order) -> None:
    for item in order.items:
        if item.listing_id:
            listing = db.query(CropListing).filter(CropListing.id == item.listing_id).first()
            if listing:
                listing.quantity_available += item.quantity


@router.post("", response_model=OrderResponse)
def create_order(
    order_in: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    customer_id = _ensure_customer_id(db, current_user)

    clean_req_id = (order_in.client_request_id or "").strip() or None
    if clean_req_id:
        existing_order = (
            db.query(Order)
            .filter(Order.customer_id == customer_id, Order.client_request_id == clean_req_id)
            .first()
        )
        if existing_order:
            return _serialize_order(existing_order)

    total_amount = 0.0
    order_items = []
    farmer_id: Optional[int] = None

    for item in order_in.items:
        listing = db.query(CropListing).filter(CropListing.id == item.listing_id).first()
        if not listing:
            raise HTTPException(status_code=404, detail=f"Listing ID {item.listing_id} not found")

        if item.quantity <= 0:
            raise HTTPException(status_code=400, detail="Order quantity must be greater than zero.")

        if listing.quantity_available < item.quantity:
            raise HTTPException(
                status_code=400,
                detail=f"Requested quantity {item.quantity} exceeds available stock ({listing.quantity_available} {listing.unit})",
            )

        if farmer_id is not None and farmer_id != listing.farmer_id:
            raise HTTPException(
                status_code=400,
                detail="Direct farm orders must contain items from a single farmer.",
            )

        subtotal = round(float(item.quantity) * float(listing.price_per_unit), 2)
        total_amount = round(total_amount + subtotal, 2)
        farmer_id = listing.farmer_id

        # Reserve stock immediately; restored cleanly if buyer cancels unpaid order
        listing.quantity_available = round(float(listing.quantity_available) - float(item.quantity), 4)

        order_item = OrderItem(
            listing_id=listing.id,
            item_title=listing.title,
            quantity=item.quantity,
            unit=listing.unit,
            unit_price=listing.price_per_unit,
            subtotal_inr=subtotal,
        )
        order_items.append(order_item)

    payment_method = (order_in.payment_method or "Cash on Delivery").strip()
    is_cod = _is_cod_method(payment_method)
    order_num = f"ORD-{uuid.uuid4().hex[:8].upper()}"

    new_order = Order(
        order_number=order_num,
        customer_id=customer_id,
        farmer_id=farmer_id,
        total_amount_inr=total_amount,
        status=OrderStatus.PENDING,
        delivery_name=order_in.delivery_name.strip(),
        delivery_phone=order_in.delivery_phone.strip(),
        delivery_address=order_in.delivery_address.strip(),
        delivery_city=order_in.delivery_city.strip(),
        delivery_pincode=order_in.delivery_pincode.strip(),
        payment_method=payment_method,
        # Never mark online/UPI orders as PAID upon order creation
        payment_status="PENDING",
        payment_mode="STANDARD",
        client_request_id=clean_req_id,
        tracking_notes=(
            "Order placed (Cash on Delivery) and awaiting farmer confirmation."
            if is_cod
            else "Order created. Awaiting payment completion."
        ),
        items=order_items,
    )
    db.add(new_order)

    # Notify farmer immediately for COD; for UPI/online orders notify on payment completion too
    if farmer_id and is_cod:
        farmer_profile = db.query(FarmerProfile).filter(FarmerProfile.id == farmer_id).first()
        if farmer_profile:
            db.add(
                Notification(
                    user_id=farmer_profile.user_id,
                    title="New COD Marketplace Order Received!",
                    message=f"Order {order_num} for Rs. {total_amount:,.2f} (Cash on Delivery) has been placed by {order_in.delivery_name}.",
                    category="ORDER_UPDATE",
                    link_url="/farmer/sales",
                )
            )

    db.commit()
    db.refresh(new_order)
    return _serialize_order(new_order)


@router.get("/my-orders", response_model=List[OrderResponse])
def get_my_orders(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if current_user.role == UserRole.FARMER and current_user.farmer_profile:
        orders = (
            db.query(Order)
            .filter(Order.farmer_id == current_user.farmer_profile.id)
            .order_by(Order.created_at.desc())
            .all()
        )
    elif current_user.role == UserRole.CUSTOMER and current_user.customer_profile:
        orders = (
            db.query(Order)
            .filter(Order.customer_id == current_user.customer_profile.id)
            .order_by(Order.created_at.desc())
            .all()
        )
    elif current_user.role == UserRole.ADMIN:
        orders = db.query(Order).order_by(Order.created_at.desc()).all()
    else:
        orders = []

    return [_serialize_order(o) for o in orders]


@router.get("/{order_id}", response_model=OrderResponse)
def get_order_by_id(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    _authorize_order_access(order, current_user)
    return _serialize_order(order)


@router.get("/{order_id}/payment-details", response_model=OrderPaymentDetailsResponse)
def get_order_payment_details(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    _authorize_order_access(order, current_user)

    farmer_profile = order.farmer
    farmer_user = farmer_profile.user if farmer_profile else None

    farmer_name = farmer_user.full_name if farmer_user else "Verified AgriVision Farmer"
    farmer_location = None
    if farmer_profile and farmer_profile.farm_location:
        farmer_location = farmer_profile.farm_location
    elif farmer_user:
        parts = [p for p in (farmer_user.city or farmer_user.district, farmer_user.state) if p]
        farmer_location = ", ".join(parts) if parts else None

    upi_id = (farmer_profile.upi_id or "").strip() if farmer_profile else ""
    upi_qr_url = (farmer_profile.upi_qr_url or "").strip() if farmer_profile else ""
    upi_configured = bool(upi_id or upi_qr_url)

    item_summaries = []
    for it in order.items:
        listing = it.listing
        item_summaries.append(
            OrderPaymentItemSummary(
                listing_id=it.listing_id,
                item_title=it.item_title,
                crop_name=listing.crop_name if listing else it.item_title,
                image_url=listing.image_url if listing else None,
                quantity=it.quantity,
                unit=it.unit,
                unit_price=it.unit_price,
                subtotal_inr=it.subtotal_inr,
            )
        )

    return OrderPaymentDetailsResponse(
        order_id=order.id,
        order_number=order.order_number,
        order_status=order.status,
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        payment_reference=order.payment_reference,
        payment_mode=order.payment_mode or "STANDARD",
        paid_at=order.paid_at,
        payment_notes=order.payment_notes,
        total_amount_inr=order.total_amount_inr,
        farmer_id=order.farmer_id,
        farmer_name=farmer_name,
        farmer_location=farmer_location,
        upi_id=upi_id or None,
        upi_qr_url=upi_qr_url or None,
        upi_configured=upi_configured,
        test_payment_enabled=bool(settings.ENABLE_TEST_PAYMENTS),
        items=item_summaries,
    )


@router.post("/{order_id}/test-payment/confirm", response_model=TestPaymentActionResponse)
def simulate_test_payment_success(
    order_id: int,
    payload: Optional[TestPaymentActionRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not settings.ENABLE_TEST_PAYMENTS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Test payment simulation is disabled in this environment.",
        )

    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    _authorize_buyer_payment_action(order, current_user)

    if order.status == OrderStatus.CANCELLED or order.payment_status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cancelled orders cannot be paid. Please place a new order.",
        )

    if order.payment_status == "PAID":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Payment has already been confirmed for this order.",
        )

    if _is_cod_method(order.payment_method):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cash on Delivery orders are settled upon delivery, not via online test payment.",
        )

    farmer_profile = order.farmer
    if _is_upi_method(order.payment_method):
        has_upi = bool(
            farmer_profile
            and ((farmer_profile.upi_id or "").strip() or (farmer_profile.upi_qr_url or "").strip())
        )
        if not has_upi:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="UPI payment is currently unavailable because the farmer has not configured a UPI ID or QR code.",
            )

    dummy_ref = f"AGRV-TEST-{uuid.uuid4().hex[:10].upper()}"
    now = datetime.now(timezone.utc)

    order.payment_status = "PAID"
    order.payment_reference = dummy_ref
    order.payment_mode = "TEST_MODE"
    order.paid_at = now
    order.payment_notes = (
        (payload.reason.strip() if payload and payload.reason else None)
        or "Simulated Test UPI Payment (Demo mode — no real money transferred)."
    )
    order.tracking_notes = f"Test UPI payment completed ({dummy_ref}). Awaiting farmer confirmation."

    if farmer_profile:
        db.add(
            Notification(
                user_id=farmer_profile.user_id,
                title="New Paid Marketplace Order Received!",
                message=(
                    f"Order {order.order_number} for Rs. {order.total_amount_inr:,.2f} "
                    f"was paid in Test UPI mode (Ref: {dummy_ref}) by {order.delivery_name}."
                ),
                category="ORDER_UPDATE",
                link_url="/farmer/sales",
            )
        )

    if order.customer and order.customer.user_id:
        db.add(
            Notification(
                user_id=order.customer.user_id,
                title="Order Payment Confirmed (Test Mode)",
                message=(
                    f"Simulated UPI payment succeeded for Order {order.order_number} "
                    f"(Ref: {dummy_ref})."
                ),
                category="ORDER_UPDATE",
                link_url="/customer/orders",
            )
        )

    db.commit()
    db.refresh(order)

    return TestPaymentActionResponse(
        success=True,
        message="Simulated test payment completed successfully. No real money was transferred.",
        payment_status=order.payment_status,
        payment_reference=order.payment_reference,
        payment_mode=order.payment_mode or "TEST_MODE",
        order=_serialize_order(order),
    )


@router.post("/{order_id}/test-payment/fail", response_model=TestPaymentActionResponse)
def simulate_test_payment_failure(
    order_id: int,
    payload: Optional[TestPaymentActionRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not settings.ENABLE_TEST_PAYMENTS:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Test payment simulation is disabled in this environment.",
        )

    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    _authorize_buyer_payment_action(order, current_user)

    if order.payment_status == "PAID":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Cannot mark an already paid order as failed.",
        )
    if order.status == OrderStatus.CANCELLED or order.payment_status == "CANCELLED":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Order has already been cancelled.",
        )

    order.payment_status = "FAILED"
    order.payment_mode = "TEST_MODE"
    order.payment_notes = (
        (payload.reason.strip() if payload and payload.reason else None)
        or "Simulated payment failure in Test Mode. You can retry payment or cancel the order."
    )
    order.tracking_notes = "Test payment attempt failed. Awaiting buyer retry or cancellation."

    db.commit()
    db.refresh(order)

    return TestPaymentActionResponse(
        success=False,
        message=order.payment_notes,
        payment_status=order.payment_status,
        payment_reference=order.payment_reference,
        payment_mode="TEST_MODE",
        order=_serialize_order(order),
    )


@router.post("/{order_id}/test-payment/cancel", response_model=TestPaymentActionResponse)
def cancel_unpaid_order_payment(
    order_id: int,
    payload: Optional[TestPaymentActionRequest] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    _authorize_buyer_payment_action(order, current_user)

    if order.payment_status == "PAID":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Paid orders cannot be cancelled from the payment screen.",
        )

    if order.status == OrderStatus.CANCELLED and order.payment_status == "CANCELLED":
        return TestPaymentActionResponse(
            success=True,
            message="Order payment was already cancelled.",
            payment_status=order.payment_status,
            payment_reference=order.payment_reference,
            payment_mode=order.payment_mode or "STANDARD",
            order=_serialize_order(order),
        )

    _restore_order_inventory(db, order)
    order.status = OrderStatus.CANCELLED
    order.payment_status = "CANCELLED"
    order.payment_notes = (
        (payload.reason.strip() if payload and payload.reason else None)
        or "Payment cancelled by buyer before completion."
    )
    order.tracking_notes = "Order cancelled because payment was not completed."

    db.commit()
    db.refresh(order)

    return TestPaymentActionResponse(
        success=True,
        message="Order cancelled and reserved stock restored.",
        payment_status=order.payment_status,
        payment_reference=order.payment_reference,
        payment_mode=order.payment_mode or "STANDARD",
        order=_serialize_order(order),
    )


@router.patch("/{order_id}/status", response_model=OrderResponse)
def update_order_status(
    order_id: int,
    status_in: OrderStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    order = db.query(Order).filter(Order.id == order_id).first()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    # Only the owning farmer or admin may update fulfillment status
    is_owner_farmer = (
        current_user.role == UserRole.FARMER
        and current_user.farmer_profile
        and order.farmer_id == current_user.farmer_profile.id
    )
    if current_user.role != UserRole.ADMIN and not is_owner_farmer:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the fulfilling farmer or administrator can update order status.",
        )

    if status_in.status == OrderStatus.CANCELLED and order.status != OrderStatus.CANCELLED:
        _restore_order_inventory(db, order)
        if order.payment_status != "PAID":
            order.payment_status = "CANCELLED"

    order.status = status_in.status
    if status_in.tracking_notes:
        order.tracking_notes = status_in.tracking_notes

    # Only mark Cash on Delivery orders as PAID upon delivery; never auto-mark failed/cancelled online orders
    if order.status == OrderStatus.DELIVERED and _is_cod_method(order.payment_method):
        order.payment_status = "PAID"
        if not order.paid_at:
            order.paid_at = datetime.now(timezone.utc)

    # Send notification to customer
    if order.customer and order.customer.user_id:
        notif = Notification(
            user_id=order.customer.user_id,
            title=f"Order Status Updated: {order.status.value}",
            message=f"Your order {order.order_number} is now {order.status.value}. {status_in.tracking_notes or ''}",
            category="ORDER_UPDATE",
            link_url="/customer/orders",
        )
        db.add(notif)

    db.commit()
    db.refresh(order)
    return _serialize_order(order)
