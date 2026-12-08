from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from app.models.order import OrderStatus


class OrderItemCreate(BaseModel):
    listing_id: int
    quantity: float = Field(..., gt=0)


class OrderItemResponse(BaseModel):
    id: int
    listing_id: Optional[int]
    item_title: str
    crop_name: Optional[str] = None
    image_url: Optional[str] = None
    quantity: float
    unit: str
    unit_price: float
    subtotal_inr: float

    class Config:
        from_attributes = True


class OrderCreate(BaseModel):
    items: List[OrderItemCreate] = Field(..., min_length=1)
    delivery_name: str = Field(..., min_length=2, max_length=255)
    delivery_phone: str = Field(..., min_length=7, max_length=50)
    delivery_address: str = Field(..., min_length=5)
    delivery_city: str = Field(..., min_length=2, max_length=100)
    delivery_pincode: str = Field(..., min_length=4, max_length=20)
    payment_method: str = "Cash on Delivery"
    client_request_id: Optional[str] = Field(default=None, max_length=120)


class OrderStatusUpdate(BaseModel):
    status: OrderStatus
    tracking_notes: Optional[str] = None


class OrderResponse(BaseModel):
    id: int
    order_number: str
    customer_id: int
    farmer_id: Optional[int]
    total_amount_inr: float
    status: OrderStatus
    delivery_name: str
    delivery_phone: str
    delivery_address: str
    delivery_city: str
    delivery_pincode: str
    payment_method: str
    payment_status: str
    payment_reference: Optional[str] = None
    payment_mode: Optional[str] = "STANDARD"
    paid_at: Optional[datetime] = None
    payment_notes: Optional[str] = None
    tracking_notes: Optional[str]
    created_at: datetime
    updated_at: datetime
    items: List[OrderItemResponse] = []
    customer_name: Optional[str] = None
    farmer_name: Optional[str] = None

    class Config:
        from_attributes = True


class OrderPaymentItemSummary(BaseModel):
    listing_id: Optional[int] = None
    item_title: str
    crop_name: Optional[str] = None
    image_url: Optional[str] = None
    quantity: float
    unit: str
    unit_price: float
    subtotal_inr: float


class OrderPaymentDetailsResponse(BaseModel):
    order_id: int
    order_number: str
    order_status: OrderStatus
    payment_method: str
    payment_status: str
    payment_reference: Optional[str] = None
    payment_mode: Optional[str] = "STANDARD"
    paid_at: Optional[datetime] = None
    payment_notes: Optional[str] = None
    total_amount_inr: float
    currency: str = "INR"
    farmer_id: Optional[int] = None
    farmer_name: str
    farmer_location: Optional[str] = None
    upi_id: Optional[str] = None
    upi_qr_url: Optional[str] = None
    upi_configured: bool = False
    test_payment_enabled: bool = True
    items: List[OrderPaymentItemSummary] = []


class TestPaymentActionRequest(BaseModel):
    reason: Optional[str] = Field(default=None, max_length=300)


class TestPaymentActionResponse(BaseModel):
    success: bool
    message: str
    payment_status: str
    payment_reference: Optional[str] = None
    payment_mode: str = "TEST_MODE"
    order: OrderResponse
