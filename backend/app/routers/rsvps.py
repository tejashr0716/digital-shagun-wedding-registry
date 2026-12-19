from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field, StrictBool, StringConstraints, model_validator
from sqlalchemy import Boolean, Column, ForeignKey, Integer, String, func, select
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import Base, get_db
from app.models import User, Wedding
from app.routers.auth import get_current_user


class GuestRsvp(Base):
    __tablename__ = "guest_rsvps"

    wedding_id = Column(PG_UUID(as_uuid=True), ForeignKey("weddings.id"), primary_key=True)
    request_id = Column(PG_UUID(as_uuid=True), primary_key=True)
    guest_name = Column(String(100), nullable=False)
    attending = Column(Boolean, nullable=False)
    party_size = Column(Integer, nullable=False)


class RsvpRequest(BaseModel):
    request_id: UUID
    guest_name: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
    attending: StrictBool
    party_size: Annotated[int, Field(strict=True, ge=0, le=6)]

    @model_validator(mode="after")
    def validate_party_size(self):
        if self.attending != (self.party_size > 0):
            raise ValueError("Attending responses require 1–6 guests and declines require zero.")
        return self


class RsvpReceipt(BaseModel):
    request_id: UUID


class RsvpSummary(BaseModel):
    responses: int
    accepted: int
    declined: int
    expected_guests: int


router = APIRouter(prefix="/api/v1/weddings", tags=["RSVPs"])


@router.post("/public/{slug}/rsvps", response_model=RsvpReceipt, responses={
    404: {"description": "Wedding not found"},
    409: {"description": "Request ID already used for a different response"},
})
async def submit_rsvp(slug: str, payload: RsvpRequest, db: AsyncSession = Depends(get_db)):
    """Save a guest response. A retry with the same request ID and answers is safe."""
    wedding_id = await db.scalar(select(Wedding.id).where(Wedding.slug == slug))
    if wedding_id is None:
        raise HTTPException(404, "Wedding not found")

    key = (wedding_id, payload.request_id)
    inserted = await db.scalar(
        insert(GuestRsvp)
        .values(wedding_id=wedding_id, **payload.model_dump())
        .on_conflict_do_nothing(index_elements=[GuestRsvp.wedding_id, GuestRsvp.request_id])
        .returning(GuestRsvp.request_id)
    )
    if inserted is None:
        saved = await db.get(GuestRsvp, key)
        if (saved.guest_name, saved.attending, saved.party_size) != (
            payload.guest_name, payload.attending, payload.party_size,
        ):
            raise HTTPException(409, "This response was already submitted with different answers.")
    await db.commit()
    return RsvpReceipt(request_id=payload.request_id)


@router.get("/me/rsvps/summary", response_model=RsvpSummary)
async def rsvp_summary(
    user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db),
):
    """Return attendance counts for weddings owned by the signed-in couple."""
    row = (await db.execute(
        select(
            func.count().label("responses"),
            func.count().filter(GuestRsvp.attending).label("accepted"),
            func.count().filter(~GuestRsvp.attending).label("declined"),
            func.coalesce(func.sum(GuestRsvp.party_size), 0).label("expected_guests"),
        )
        .select_from(GuestRsvp)
        .join(Wedding, Wedding.id == GuestRsvp.wedding_id)
        .where(Wedding.couple_id == user.id)
    )).mappings().one()
    return RsvpSummary(**row)
