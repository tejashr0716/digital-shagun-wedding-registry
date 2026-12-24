import uuid
import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_goal_templates_include_house_honeymoon_and_car_with_steps(client: AsyncClient):
    res = await client.get("/api/v1/goals/templates")
    assert res.status_code == 200
    templates = res.json()["templates"]
    keys = {t["key"] for t in templates}
    assert {"house", "honeymoon", "car"}.issubset(keys)
    for t in templates:
        assert len(t["steps"]) >= 3
        assert sum(s["target_amount"] for s in t["steps"]) == t["target_amount"]


@pytest.mark.asyncio
async def test_full_couple_registration_goal_steps_and_guest_step_contribution(client: AsyncClient):
    # 1. Register new couple
    unique_phone = f"+9197{uuid.uuid4().int % 10**8:08d}"
    auth = await client.post("/api/v1/auth/otp/verify", json={"phone_number": unique_phone, "otp_code": "123456"})
    assert auth.status_code == 200
    headers = {"Authorization": f"Bearer {auth.json()['access_token']}"}
    slug = f"ananya-and-vikram-{uuid.uuid4().hex[:6]}"

    # 2. Save wedding profile with gallery photos & live stream URL
    w_res = await client.post("/api/v1/weddings/", headers=headers, json={
        "bride_name": "Ananya",
        "groom_name": "Vikram",
        "event_date": "2026-12-30",
        "venue": "Udaipur Palace",
        "story": "Join our celebration!",
        "gallery_photos": ["/photos/couple-hero.svg", "/photos/ceremony.svg"],
        "live_stream_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        "slug": slug,
    })
    assert w_res.status_code == 200
    wedding_id = w_res.json()["id"]

    # 3. Save UPI & Bank payout details
    kyc = await client.put("/api/v1/weddings/payout-kyc", headers=headers, json={
        "account_number": "98765432101234",
        "ifsc_code": "ICIC0000123",
        "account_holder_name": "Ananya and Vikram",
        "bank_name": "ICICI Bank",
        "upi_id": "ananyavikram@okicici",
    })
    assert kyc.status_code == 200

    # 4. Create Dream House goal with custom small steps
    g_res = await client.post("/api/v1/goals/", headers=headers, json={
        "title": "Build Our Dream House",
        "category": "HOUSE",
        "target_amount": 500000,
        "steps": [
            {"title": "Foundation & Cement", "target_amount": 200000, "sort_order": 0},
            {"title": "Roofing & Bricks", "target_amount": 300000, "sort_order": 1},
        ],
    })
    assert g_res.status_code == 200
    goal = g_res.json()
    assert len(goal["steps"]) == 2
    step_id = goal["steps"][0]["id"]

    # 5. Guest scans QR -> opens public page -> sees photos, live URL, masked bank + UPI, and steps!
    pub = await client.get(f"/api/v1/weddings/public/{slug}")
    assert pub.status_code == 200
    body = pub.json()
    assert len(body["wedding"]["gallery_photos"]) == 2
    assert "youtube.com" in body["wedding"]["live_stream_url"]
    assert body["public_payment_details"]["upi_id"] == "ananyavikram@okicici"
    assert "full_account_number" not in str(body["public_payment_details"])
    assert body["goals"][0]["steps"][0]["title"] == "Foundation & Cement"

    # 6. Guest contributes directly to the small step "Foundation & Cement"
    init = await client.post("/api/v1/gifts/initiate", json={
        "wedding_id": wedding_id,
        "goal_id": goal["id"],
        "goal_step_id": step_id,
        "guest_name": "Uncle Suresh",
        "guest_message": "Blessings for your new home foundation!",
        "amount": 10000,
        "cover_fee_by_guest": False,
    })
    assert init.status_code == 200
    ver = await client.post("/api/v1/gifts/verify", json={
        "gift_id": init.json()["gift_id"],
        "razorpay_order_id": init.json()["razorpay_order_id"],
        "razorpay_payment_id": f"pay_step_{uuid.uuid4().hex[:8]}",
        "razorpay_signature": "mock_signature_test_pass",
    })
    assert ver.status_code == 200
    net_expected = ver.json()["net_amount"]

    # 7. Reload public page -> BOTH parent goal AND exact small step increased by net_expected!
    pub2 = (await client.get(f"/api/v1/weddings/public/{slug}")).json()
    updated_goal = pub2["goals"][0]
    assert abs(updated_goal["collected_amount"] - net_expected) < 0.01
    assert abs(updated_goal["steps"][0]["collected_amount"] - net_expected) < 0.01
    assert updated_goal["steps"][1]["collected_amount"] == 0.0
