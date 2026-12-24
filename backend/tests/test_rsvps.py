from asyncio import gather
from uuid import uuid4

import pytest


GUEST_URL = "/api/v1/weddings/public/priya-and-rohit/rsvps"
SUMMARY_URL = "/api/v1/weddings/me/rsvps/summary"


def response(attending=True, party_size=2):
    return {
        "request_id": str(uuid4()),
        "guest_name": "RSVP Test Guest",
        "attending": attending,
        "party_size": party_size,
    }


@pytest.mark.parametrize("attending,party_size", [(False, 1), (True, 0), (True, 7), (True, "2")])
async def test_party_size_validation(client, attending, party_size):
    result = await client.post(GUEST_URL, json=response(attending, party_size))
    assert result.status_code == 422


async def test_unknown_wedding(client):
    result = await client.post("/api/v1/weddings/public/no-such-wedding/rsvps", json=response())
    assert result.status_code == 404


async def test_concurrent_retries_and_conflicting_payload(client, auth_headers):
    before = (await client.get(SUMMARY_URL, headers=auth_headers)).json()
    payload = response()
    results = await gather(*(client.post(GUEST_URL, json=payload) for _ in range(4)))
    assert all(result.status_code == 200 for result in results)
    assert all(result.json() == {"request_id": payload["request_id"]} for result in results)
    conflict = await client.post(GUEST_URL, json={**payload, "party_size": 3})
    assert conflict.status_code == 409

    assert (await client.post(GUEST_URL, json=response(False, 0))).status_code == 200
    after = (await client.get(SUMMARY_URL, headers=auth_headers)).json()
    assert after == {
        "responses": before["responses"] + 2,
        "accepted": before["accepted"] + 1,
        "declined": before["declined"] + 1,
        "expected_guests": before["expected_guests"] + 2,
    }


async def test_summary_requires_authentication_and_is_scoped_to_owner(client):
    assert (await client.get(SUMMARY_URL)).status_code in (401, 403)
    phone = f"+919{uuid4().int % 10**9:09d}"
    login = await client.post("/api/v1/auth/otp/verify", json={
        "phone_number": phone,
        "otp_code": "123456",
    })
    assert login.status_code == 200
    summary = await client.get(SUMMARY_URL, headers={
        "Authorization": f"Bearer {login.json()['access_token']}",
    })
    assert summary.status_code == 200
    assert summary.json() == {"responses": 0, "accepted": 0, "declined": 0, "expected_guests": 0}


async def test_rsvp_openapi_contract(client):
    openapi = (await client.get("/openapi.json")).json()
    paths = openapi["paths"]
    submit = paths["/api/v1/weddings/public/{slug}/rsvps"]["post"]
    assert submit["requestBody"]["content"]["application/json"]["schema"]["$ref"].endswith("/RsvpRequest")
    assert "409" in submit["responses"]
    assert paths[SUMMARY_URL]["get"]["security"]
