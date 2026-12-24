import uuid
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models import User, Wedding, RegistryGoal, GoalStep
from app.schemas import RegistryGoalCreate, RegistryGoalUpdate, RegistryGoalOut, GoalStepCreate, GoalStepOut
from app.routers.auth import get_current_user
from app.services.redis_service import invalidate_cache

router = APIRouter(prefix="/api/v1/goals", tags=["Registry Goals"])

GOAL_TEMPLATES = [
    {
        "key": "house",
        "title": "Build Our Dream House",
        "category": "HOUSE",
        "target_amount": 1500000,
        "cover_image_url": "/photos/goal-house.svg",
        "steps": [
            {"title": "Land & Registration", "target_amount": 400000},
            {"title": "Foundation & Cement", "target_amount": 300000},
            {"title": "Brickwork & Roofing", "target_amount": 350000},
            {"title": "Electrical & Plumbing", "target_amount": 200000},
            {"title": "Interior & Furniture", "target_amount": 250000},
        ],
    },
    {
        "key": "honeymoon",
        "title": "Honeymoon Trip",
        "category": "HONEYMOON",
        "target_amount": 300000,
        "cover_image_url": "/photos/goal-honeymoon.svg",
        "steps": [
            {"title": "Return Flights", "target_amount": 110000},
            {"title": "Resort & Villa Stay", "target_amount": 110000},
            {"title": "Local Sightseeing & Transfers", "target_amount": 45000},
            {"title": "Candlelight Dinners & Experiences", "target_amount": 35000},
        ],
    },
    {
        "key": "car",
        "title": "Buy Our New Car",
        "category": "CAR",
        "target_amount": 1200000,
        "cover_image_url": "/photos/goal-car.svg",
        "steps": [
            {"title": "Booking & Down Payment", "target_amount": 750000},
            {"title": "RTO Registration & Insurance", "target_amount": 250000},
            {"title": "Safety Dashcam & Accessories", "target_amount": 120000},
            {"title": "First Family Road Trip Fuel", "target_amount": 80000},
        ],
    },
]


def _serialize_goal(g: RegistryGoal) -> RegistryGoalOut:
    pct = float((g.collected_amount / g.target_amount) * 100) if g.target_amount > 0 else 0.0
    steps_out = [
        GoalStepOut(
            id=s.id,
            goal_id=s.goal_id,
            title=s.title,
            target_amount=float(s.target_amount),
            collected_amount=float(s.collected_amount),
            percentage_funded=min(round(float((s.collected_amount / s.target_amount) * 100), 1), 100.0) if s.target_amount > 0 else 0.0,
            sort_order=s.sort_order,
        )
        for s in sorted(g.steps or [], key=lambda x: (x.sort_order, x.created_at))
    ]
    return RegistryGoalOut(
        id=g.id,
        wedding_id=g.wedding_id,
        title=g.title,
        category=g.category,
        target_amount=float(g.target_amount),
        collected_amount=float(g.collected_amount),
        percentage_funded=min(round(pct, 1), 100.0),
        cover_image_url=g.cover_image_url,
        show_target_amount=g.show_target_amount,
        is_active=g.is_active,
        steps=steps_out,
        created_at=g.created_at,
    )


@router.get("/templates")
async def get_goal_templates():
    """Returns pre-built dream goal templates (House, Honeymoon, New Car) with step-by-step budgets."""
    return {"templates": GOAL_TEMPLATES}


@router.get("/my-goals", response_model=List[RegistryGoalOut])
async def list_my_goals(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Please create your wedding profile first")

    stmt = (
        select(RegistryGoal)
        .options(selectinload(RegistryGoal.steps))
        .where(RegistryGoal.wedding_id == wedding.id)
        .order_by(RegistryGoal.created_at)
    )
    goals = (await db.execute(stmt)).scalars().all()
    return [_serialize_goal(g) for g in goals]


@router.post("/", response_model=RegistryGoalOut)
async def create_goal(
    payload: RegistryGoalCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=400, detail="Create your wedding profile before adding registry goals")

    default_images = {
        "HOUSE": "/photos/goal-house.svg",
        "DOWNPAYMENT": "/photos/goal-house.svg",
        "HONEYMOON": "/photos/goal-honeymoon.svg",
        "CAR": "/photos/goal-car.svg",
        "CHARITY": "/photos/couple-hero.svg",
        "CUSTOM": "/photos/goal-house.svg",
    }
    cat = payload.category.upper().strip()
    img = payload.cover_image_url or default_images.get(cat, default_images["CUSTOM"])

    target = payload.target_amount
    if payload.steps:
        step_sum = sum(s.target_amount for s in payload.steps)
        if step_sum > target:
            target = step_sum

    goal = RegistryGoal(
        wedding_id=wedding.id,
        title=payload.title.strip(),
        category=cat,
        target_amount=target,
        collected_amount=0.00,
        cover_image_url=img,
        show_target_amount=payload.show_target_amount,
        is_active=payload.is_active,
    )
    db.add(goal)
    await db.flush()

    if payload.steps:
        for idx, s in enumerate(payload.steps):
            db.add(GoalStep(
                goal_id=goal.id,
                title=s.title.strip(),
                target_amount=s.target_amount,
                collected_amount=0.00,
                sort_order=s.sort_order or idx,
            ))

    await db.commit()
    reloaded = (
        await db.execute(
            select(RegistryGoal).options(selectinload(RegistryGoal.steps)).where(RegistryGoal.id == goal.id)
        )
    ).scalar_one()
    await invalidate_cache(f"wedding:public:{wedding.slug}")
    return _serialize_goal(reloaded)


@router.post("/{goal_id}/steps", response_model=GoalStepOut, status_code=201)
async def add_goal_step(
    goal_id: uuid.UUID,
    payload: GoalStepCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    g = (
        await db.execute(select(RegistryGoal).where(RegistryGoal.id == goal_id, RegistryGoal.wedding_id == wedding.id))
    ).scalar_one_or_none()
    if not g:
        raise HTTPException(status_code=404, detail="Goal not found")

    step = GoalStep(
        goal_id=g.id,
        title=payload.title.strip(),
        target_amount=payload.target_amount,
        collected_amount=0.00,
        sort_order=payload.sort_order,
    )
    db.add(step)
    await db.commit()
    await db.refresh(step)
    await invalidate_cache(f"wedding:public:{wedding.slug}")
    return GoalStepOut(
        id=step.id,
        goal_id=step.goal_id,
        title=step.title,
        target_amount=float(step.target_amount),
        collected_amount=0.0,
        percentage_funded=0.0,
        sort_order=step.sort_order,
    )


@router.delete("/{goal_id}/steps/{step_id}")
async def delete_goal_step(
    goal_id: uuid.UUID,
    step_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    step = (
        await db.execute(
            select(GoalStep)
            .join(RegistryGoal, GoalStep.goal_id == RegistryGoal.id)
            .where(GoalStep.id == step_id, GoalStep.goal_id == goal_id, RegistryGoal.wedding_id == wedding.id)
        )
    ).scalar_one_or_none()
    if not step:
        raise HTTPException(status_code=404, detail="Goal step not found")

    await db.delete(step)
    await db.commit()
    await invalidate_cache(f"wedding:public:{wedding.slug}")
    return {"success": True, "message": "Step removed"}


@router.put("/{goal_id}", response_model=RegistryGoalOut)
async def update_goal(
    goal_id: uuid.UUID,
    payload: RegistryGoalUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    goal = (
        await db.execute(
            select(RegistryGoal)
            .options(selectinload(RegistryGoal.steps))
            .where(RegistryGoal.id == goal_id, RegistryGoal.wedding_id == wedding.id)
        )
    ).scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    if payload.title is not None:
        goal.title = payload.title.strip()
    if payload.category is not None:
        goal.category = payload.category.upper().strip()
    if payload.target_amount is not None:
        goal.target_amount = payload.target_amount
    if payload.cover_image_url is not None:
        goal.cover_image_url = payload.cover_image_url
    if payload.show_target_amount is not None:
        goal.show_target_amount = payload.show_target_amount
    if payload.is_active is not None:
        goal.is_active = payload.is_active

    await db.commit()
    await db.refresh(goal)
    await invalidate_cache(f"wedding:public:{wedding.slug}")
    return _serialize_goal(goal)


@router.delete("/{goal_id}")
async def delete_goal(
    goal_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    w_res = await db.execute(select(Wedding).where(Wedding.couple_id == current_user.id))
    wedding = w_res.scalar_one_or_none()
    if not wedding:
        raise HTTPException(status_code=404, detail="Wedding not found")

    goal = (
        await db.execute(
            select(RegistryGoal).where(RegistryGoal.id == goal_id, RegistryGoal.wedding_id == wedding.id)
        )
    ).scalar_one_or_none()
    if not goal:
        raise HTTPException(status_code=404, detail="Goal not found")

    await db.delete(goal)
    await db.commit()
    await invalidate_cache(f"wedding:public:{wedding.slug}")
    return {"success": True, "message": "Goal removed from registry"}
