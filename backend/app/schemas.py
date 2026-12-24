import uuid
from datetime import datetime, date
from typing import Optional, List, Any, Dict
from pydantic import BaseModel, Field, EmailStr, field_validator, model_validator

# Auth Schemas
class OTPRequest(BaseModel):
    phone_number: str = Field(..., example="+919876543210")

class OTPVerify(BaseModel):
    phone_number: str = Field(..., example="+919876543210")
    otp_code: str = Field(..., example="123456")

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: uuid.UUID
    phone_number: str
    role: str
    wedding_slug: Optional[str] = None

# Wedding Schemas
class WeddingBase(BaseModel):
    bride_name: str
    groom_name: str
    event_date: date
    venue: Optional[str] = None
    story: Optional[str] = None
    cover_image_url: Optional[str] = None
    gallery_photos: Optional[List[str]] = None
    live_stream_url: Optional[str] = None

class WeddingCreate(WeddingBase):
    slug: Optional[str] = None

class WeddingUpdate(BaseModel):
    bride_name: Optional[str] = None
    groom_name: Optional[str] = None
    event_date: Optional[date] = None
    venue: Optional[str] = None
    story: Optional[str] = None
    cover_image_url: Optional[str] = None
    gallery_photos: Optional[List[str]] = None
    live_stream_url: Optional[str] = None
    slug: Optional[str] = None

class PayoutKYCUpdate(BaseModel):
    account_number: str
    ifsc_code: str
    account_holder_name: str
    bank_name: Optional[str] = None
    upi_id: Optional[str] = None

class WeddingOut(WeddingBase):
    id: uuid.UUID
    couple_id: uuid.UUID
    slug: str
    payout_bank_account: Optional[Dict[str, Any]] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Registry Goal & Step Schemas
class GoalStepCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=150)
    target_amount: float = Field(..., gt=0)
    sort_order: int = 0

class GoalStepOut(BaseModel):
    id: uuid.UUID
    goal_id: uuid.UUID
    title: str
    target_amount: float
    collected_amount: float
    percentage_funded: float = 0.0
    sort_order: int = 0

    class Config:
        from_attributes = True

class RegistryGoalBase(BaseModel):
    title: str
    category: str  # 'HOUSE', 'HONEYMOON', 'CAR', 'DOWNPAYMENT', 'CHARITY', 'CUSTOM'
    target_amount: float = Field(..., gt=0)
    cover_image_url: Optional[str] = None
    show_target_amount: bool = True
    is_active: bool = True

class RegistryGoalCreate(RegistryGoalBase):
    steps: Optional[List[GoalStepCreate]] = None

class RegistryGoalUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    target_amount: Optional[float] = None
    cover_image_url: Optional[str] = None
    show_target_amount: Optional[bool] = None
    is_active: Optional[bool] = None

class RegistryGoalOut(RegistryGoalBase):
    id: uuid.UUID
    wedding_id: uuid.UUID
    collected_amount: float
    percentage_funded: float = 0.0
    steps: List[GoalStepOut] = Field(default_factory=list)
    created_at: datetime

    class Config:
        from_attributes = True

# Gift Schemas
class GiftInitiateRequest(BaseModel):
    wedding_id: uuid.UUID
    goal_id: Optional[uuid.UUID] = None
    goal_step_id: Optional[uuid.UUID] = None
    guest_name: str
    guest_phone: Optional[str] = None
    guest_message: Optional[str] = None
    amount: float = Field(..., gt=0)
    cover_fee_by_guest: bool = False  # If True, add 2% to gross amount

class GiftInitiateResponse(BaseModel):
    gift_id: uuid.UUID
    razorpay_order_id: str
    amount: float
    currency: str = "INR"
    key_id: str
    guest_name: str
    wedding_title: str

class GiftVerifyRequest(BaseModel):
    gift_id: uuid.UUID
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str

class GiftOut(BaseModel):
    id: uuid.UUID
    wedding_id: uuid.UUID
    goal_id: Optional[uuid.UUID] = None
    goal_step_id: Optional[uuid.UUID] = None
    goal_title: Optional[str] = None
    step_title: Optional[str] = None
    guest_name: str
    guest_phone: Optional[str] = None
    guest_message: Optional[str] = None
    gross_amount: float
    platform_fee: float
    net_amount: float
    payment_status: str
    razorpay_order_id: Optional[str] = None
    razorpay_payment_id: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Public Wedding Page Response
class PublicWeddingView(BaseModel):
    wedding: WeddingOut
    goals: List[RegistryGoalOut]
    recent_blessings: List[GiftOut]
    total_blessings_count: int
    total_collected_gross: float
    public_payment_details: Optional[Dict[str, Any]] = None

# Couple Dashboard Analytics
class DashboardOverview(BaseModel):
    wedding_id: uuid.UUID
    slug: str
    couple_title: str
    event_date: date
    days_until_wedding: int
    total_collected_gross: float
    total_platform_fee: float
    total_net_payout: float
    total_gifts_count: int
    goals_progress: List[Dict[str, Any]]
    payout_bank_configured: bool
    recent_gifts: List[GiftOut]

# Webhook Request
class RazorpayWebhookPayload(BaseModel):
    event: str
    payload: Dict[str, Any]

# RSVP Schemas
ALLOWED_MEALS = {"Vegetarian", "Non-Vegetarian", "Vegan", "Jain", "None"}

class RSVPSubmitRequest(BaseModel):
    request_id: Optional[str] = Field(None, min_length=1, max_length=100)
    guest_name: str = Field(..., min_length=1, max_length=150)
    guest_email: EmailStr
    attending: bool
    party_size: int = Field(..., ge=0, le=6)
    meal_preference: str = Field(default="Vegetarian", max_length=40)
    message: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("guest_name")
    @classmethod
    def clean_name(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("Guest name cannot be blank")
        return cleaned

    @field_validator("request_id")
    @classmethod
    def clean_request_id(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("request_id cannot be blank")
        return cleaned

    @field_validator("meal_preference")
    @classmethod
    def clean_meal(cls, v: str) -> str:
        cleaned = v.strip()
        if cleaned not in ALLOWED_MEALS:
            raise ValueError(f"meal_preference must be one of {sorted(ALLOWED_MEALS)}")
        return cleaned

    @model_validator(mode="after")
    def validate_party_size(self) -> "RSVPSubmitRequest":
        if self.attending and (self.party_size < 1 or self.party_size > 6):
            raise ValueError("Attending guests must have a party size between 1 and 6")
        if not self.attending and self.party_size != 0:
            raise ValueError("Declined RSVPs must have a party size of 0")
        return self

class RSVPOut(BaseModel):
    id: uuid.UUID
    wedding_id: uuid.UUID
    request_id: str
    guest_name: str
    guest_email: str
    attending: bool
    party_size: int
    meal_preference: str
    message: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class RSVPSubmitResponse(BaseModel):
    rsvp: RSVPOut
    duplicate_prevented: bool
    message: str

class RSVPSummary(BaseModel):
    total_responses: int
    attending_count: int
    declined_count: int
    expected_headcount: int
    meals: Dict[str, int]

class RSVPManageResponse(BaseModel):
    wedding_slug: str
    summary: RSVPSummary
    rsvps: List[RSVPOut]
