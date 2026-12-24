import csv
import io
import uuid
from typing import Dict, Optional
from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import RSVP, User, Wedding
from app.routers.auth import get_current_user
from app.schemas import (
    RSVPManageResponse,
    RSVPOut,
    RSVPSubmitRequest,
    RSVPSubmitResponse,
    RSVPSummary,
)

router = APIRouter(prefix="/api/v1/rsvps", tags=["RSVPs"])


def _canonical_rsvp_tuple(
    wedding_id: uuid.UUID,
    guest_name: str,
    guest_email: str,
    attending: bool,
    party_size: int,
    meal_preference: str,
    message: Optional[str],
):
    return (
        str(wedding_id),
        guest_name.strip(),
        guest_email.strip().lower(),
        bool(attending),
        int(party_size),
        meal_preference.strip(),
        (message or "").strip(),
    )


@router.post("/{slug}", response_model=RSVPSubmitResponse, status_code=status.HTTP_201_CREATED)
async def submit_rsvp(
    slug: str,
    payload: RSVPSubmitRequest,
    response: Response,
    x_request_id: Optional[str] = Header(default=None, alias="X-Request-Id"),
    db: AsyncSession = Depends(get_db),
):
    """Submit a guest RSVP with request-ID idempotency backed by PostgreSQL UNIQUE(request_id)."""
    request_id = (payload.request_id or (x_request_id.strip() if x_request_id else None) or str(uuid.uuid4()))
    if len(request_id) > 100:
        raise HTTPException(status_code=422, detail="request_id must be at most 100 characters")

    w_res = await db.execute(select(Wedding).where(Wedding.slug == slug))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding registry not found")

    meal = "None" if not payload.attending else payload.meal_preference
    clean_email = str(payload.guest_email).strip().lower()
    clean_msg = payload.message.strip() if payload.message else None
    incoming = _canonical_rsvp_tuple(
        wedding.id,
        payload.guest_name,
        clean_email,
        payload.attending,
        payload.party_size,
        meal,
        clean_msg,
    )

    new_rsvp = RSVP(
        wedding_id=wedding.id,
        request_id=request_id,
        guest_name=payload.guest_name,
        guest_email=clean_email,
        attending=payload.attending,
        party_size=payload.party_size,
        meal_preference=meal,
        message=clean_msg,
    )
    db.add(new_rsvp)
    try:
        await db.commit()
        await db.refresh(new_rsvp)
        return RSVPSubmitResponse(
            rsvp=RSVPOut.model_validate(new_rsvp),
            duplicate_prevented=False,
            message="RSVP saved successfully.",
        )
    except IntegrityError:
        await db.rollback()
        existing_res = await db.execute(select(RSVP).where(RSVP.request_id == request_id))
        existing = existing_res.scalar_one_or_none()
        if not existing:
            raise HTTPException(status_code=500, detail="Could not persist or retrieve RSVP")

        stored = _canonical_rsvp_tuple(
            existing.wedding_id,
            existing.guest_name,
            existing.guest_email,
            existing.attending,
            existing.party_size,
            existing.meal_preference,
            existing.message,
        )
        if stored != incoming:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This request_id was already used with different RSVP details.",
            )

        response.status_code = status.HTTP_200_OK
        return RSVPSubmitResponse(
            rsvp=RSVPOut.model_validate(existing),
            duplicate_prevented=True,
            message="Duplicate retry recognized. Returning existing RSVP without creating a duplicate record.",
        )


@router.get("/manage", response_model=RSVPManageResponse)
async def manage_rsvps(
    attending: Optional[str] = None,
    search: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Couple organizer RSVP dashboard API with summary metrics, filters, and search."""
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    all_res = await db.execute(
        select(RSVP).where(RSVP.wedding_id == wedding.id).order_by(desc(RSVP.created_at))
    )
    all_rows = all_res.scalars().all()

    meals: Dict[str, int] = {}
    attending_count = 0
    declined_count = 0
    expected_headcount = 0
    for row in all_rows:
        if row.attending:
            attending_count += 1
            expected_headcount += row.party_size
            meals[row.meal_preference] = meals.get(row.meal_preference, 0) + row.party_size
        else:
            declined_count += 1

    filtered = list(all_rows)
    if attending == "yes":
        filtered = [r for r in filtered if r.attending]
    elif attending == "no":
        filtered = [r for r in filtered if not r.attending]

    if search and search.strip():
        q = search.strip().lower()
        filtered = [
            r for r in filtered
            if q in r.guest_name.lower()
            or q in r.guest_email.lower()
            or q in r.request_id.lower()
            or (r.message and q in r.message.lower())
        ]

    return RSVPManageResponse(
        wedding_slug=wedding.slug,
        summary=RSVPSummary(
            total_responses=len(all_rows),
            attending_count=attending_count,
            declined_count=declined_count,
            expected_headcount=expected_headcount,
            meals=meals,
        ),
        rsvps=[RSVPOut.model_validate(r) for r in filtered],
    )


@router.get("/export/csv")
async def export_rsvps_csv(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    res = await db.execute(
        select(RSVP).where(RSVP.wedding_id == wedding.id).order_by(desc(RSVP.created_at))
    )
    rows = res.scalars().all()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Request ID", "Guest Name", "Email", "Attending", "Party Size", "Meal Preference", "Message", "Submitted At"])
    for r in rows:
        writer.writerow([
            r.request_id,
            r.guest_name,
            r.guest_email,
            "Yes" if r.attending else "No",
            r.party_size,
            r.meal_preference,
            r.message or "",
            r.created_at.isoformat() if r.created_at else "",
        ])
    output.seek(0)

    return StreamingResponse(
        iter([output.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": f'attachment; filename="rsvps-{wedding.slug}.csv"'},
    )
