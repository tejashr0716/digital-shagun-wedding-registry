import asyncio
import uuid
import pytest
from httpx import AsyncClient
from sqlalchemy import func, select

from app.database import AsyncSessionLocal
from app.models import RSVP


@pytest.mark.asyncio
async def test_rsvp_create_and_idempotent_replay(client: AsyncClient):
    req_id = f"req_test_{uuid.uuid4().hex[:12]}"
    payload = {
        "request_id": req_id,
        "guest_name": "Kiran Rao",
        "guest_email": "kiran.rao@example.com",
        "attending": True,
        "party_size": 2,
        "meal_preference": "Vegetarian",
        "message": "Looking forward to celebrating!",
    }

    res1 = await client.post("/api/v1/rsvps/priya-and-rohit", json=payload)
    assert res1.status_code == 201
    data1 = res1.json()
    assert data1["duplicate_prevented"] is False
    assert data1["rsvp"]["request_id"] == req_id
    assert data1["rsvp"]["party_size"] == 2

    # Sequential replay returns 200 with same ID and duplicate_prevented=True
    res2 = await client.post("/api/v1/rsvps/priya-and-rohit", json=payload)
    assert res2.status_code == 200
    data2 = res2.json()
    assert data2["duplicate_prevented"] is True
    assert data2["rsvp"]["id"] == data1["rsvp"]["id"]


@pytest.mark.asyncio
async def test_rsvp_prevents_duplicates_across_4_simultaneous_retries(client: AsyncClient):
    req_id = f"req_race4_{uuid.uuid4().hex[:12]}"
    payload = {
        "request_id": req_id,
        "guest_name": "Ananya Iyer",
        "guest_email": "ananya.iyer@example.com",
        "attending": True,
        "party_size": 3,
        "meal_preference": "Jain",
        "message": "Simultaneous retry stress check",
    }

    responses = await asyncio.gather(
        *[client.post("/api/v1/rsvps/priya-and-rohit", json=payload) for _ in range(4)]
    )

    statuses = [r.status_code for r in responses]
    assert all(code in (200, 201) for code in statuses), f"Unexpected statuses: {statuses}"
    assert statuses.count(201) == 1, f"Expected exactly one 201 insert, got: {statuses}"
    assert statuses.count(200) == 3, f"Expected three 200 deduplicated replays, got: {statuses}"

    rsvp_ids = {r.json()["rsvp"]["id"] for r in responses}
    assert len(rsvp_ids) == 1

    async with AsyncSessionLocal() as session:
        count = (
            await session.execute(select(func.count(RSVP.id)).where(RSVP.request_id == req_id))
        ).scalar_one()
        assert count == 1


@pytest.mark.asyncio
async def test_rsvp_conflicting_payload_same_request_id_returns_409(client: AsyncClient):
    req_id = f"req_conflict_{uuid.uuid4().hex[:12]}"
    payload1 = {
        "request_id": req_id,
        "guest_name": "Dev Patel",
        "guest_email": "dev@example.com",
        "attending": True,
        "party_size": 2,
        "meal_preference": "Vegan",
    }
    res1 = await client.post("/api/v1/rsvps/priya-and-rohit", json=payload1)
    assert res1.status_code == 201

    payload2 = dict(payload1, party_size=4)
    res2 = await client.post("/api/v1/rsvps/priya-and-rohit", json=payload2)
    assert res2.status_code == 409


@pytest.mark.asyncio
async def test_rsvp_validation_and_edge_cases(client: AsyncClient):
    # Empty body
    assert (await client.post("/api/v1/rsvps/priya-and-rohit", json={})).status_code == 422

    # Whitespace-only name
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "   ",
        "guest_email": "valid@example.com",
        "attending": True,
        "party_size": 1,
    })
    assert r.status_code == 422

    # Invalid email
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "Guest",
        "guest_email": "not-an-email",
        "attending": True,
        "party_size": 1,
    })
    assert r.status_code == 422

    # Attending with party_size=0
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "Guest",
        "guest_email": "g@example.com",
        "attending": True,
        "party_size": 0,
    })
    assert r.status_code == 422

    # Attending with party_size=7
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "Guest",
        "guest_email": "g@example.com",
        "attending": True,
        "party_size": 7,
    })
    assert r.status_code == 422

    # Declined with party_size=2
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "Guest",
        "guest_email": "g@example.com",
        "attending": False,
        "party_size": 2,
    })
    assert r.status_code == 422

    # Missing wedding slug
    r = await client.post("/api/v1/rsvps/does-not-exist", json={
        "guest_name": "Guest",
        "guest_email": "g@example.com",
        "attending": False,
        "party_size": 0,
    })
    assert r.status_code == 404

    # Invalid meal preference
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "guest_name": "Guest",
        "guest_email": "g@example.com",
        "attending": True,
        "party_size": 1,
        "meal_preference": "Mystery",
    })
    assert r.status_code == 422

    # SQL-injection-like string is safely parameterized
    req_id = f"req_sqli_{uuid.uuid4().hex[:8]}"
    r = await client.post("/api/v1/rsvps/priya-and-rohit", json={
        "request_id": req_id,
        "guest_name": "'; DROP TABLE rsvps; --",
        "guest_email": "safe@example.com",
        "attending": False,
        "party_size": 0,
        "message": "Robert'); DROP TABLE students;--",
    })
    assert r.status_code == 201
    assert r.json()["rsvp"]["guest_name"] == "'; DROP TABLE rsvps; --"


@pytest.mark.asyncio
async def test_rsvp_dashboard_auth_filters_and_csv(client: AsyncClient, auth_headers: dict):
    # Unauthenticated access rejected
    assert (await client.get("/api/v1/rsvps/manage")).status_code == 401
    assert (await client.get("/api/v1/rsvps/export/csv")).status_code == 401

    # Authenticated dashboard summary
    res = await client.get("/api/v1/rsvps/manage", headers=auth_headers)
    assert res.status_code == 200
    body = res.json()
    assert body["wedding_slug"] == "priya-and-rohit"
    summary = body["summary"]
    assert summary["total_responses"] >= 6
    assert summary["attending_count"] + summary["declined_count"] == summary["total_responses"]
    assert summary["expected_headcount"] >= 10

    # Filters work
    yes_res = await client.get("/api/v1/rsvps/manage?attending=yes", headers=auth_headers)
    assert yes_res.status_code == 200
    assert all(r["attending"] is True for r in yes_res.json()["rsvps"])

    no_res = await client.get("/api/v1/rsvps/manage?attending=no", headers=auth_headers)
    assert no_res.status_code == 200
    assert all(r["attending"] is False for r in no_res.json()["rsvps"])

    # Search works
    search_res = await client.get("/api/v1/rsvps/manage?search=Meera", headers=auth_headers)
    assert search_res.status_code == 200
    assert any("Meera" in r["guest_name"] for r in search_res.json()["rsvps"])

    # CSV export works
    csv_res = await client.get("/api/v1/rsvps/export/csv", headers=auth_headers)
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.headers.get("content-type", "")
    assert "Request ID,Guest Name,Email,Attending,Party Size" in csv_res.text
