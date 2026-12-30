# Digital Wedding Gift — Goal-Based Registry & RSVP Platform

> **Modernizing traditional Indian wedding gifting (Shagun) with step-by-step dream goal budgets, auto-generated venue QR scanners, photo galleries, live broadcasts, and idempotent guest RSVPs.**

[![Static Preview](https://img.shields.io/badge/Static_Preview-GitHub_Pages-5331C6?style=flat-square&logo=github)](https://tejashr0716.github.io/digital-wedding-gift/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Backend-009688?style=flat-square&logo=fastapi)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Next.js_16-Frontend-000000?style=flat-square&logo=next.js)](https://nextjs.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-ACID_Ledger-336791?style=flat-square&logo=postgresql)](https://www.postgresql.org)
[![Pytest](https://img.shields.io/badge/Pytest-21%2F21_Passed-10B981?style=flat-square&logo=pytest)](backend/tests/)

> **Honest Scope & Demo Status:** The GitHub Pages link ([tejashr0716.github.io/digital-wedding-gift](https://tejashr0716.github.io/digital-wedding-gift/)) is a **static browser-only preview** (sample data stays in your browser). The full FastAPI + PostgreSQL + Redis + Next.js application runs locally; payments, UPI QR checkouts, and OTP codes operate in **test mode** against a PostgreSQL ledger (no real bank settlement), and seeded couples (`Priya & Rohit`) are synthetic sample data.

---

## Real Problem Solved

At Indian weddings, couples often receive duplicate boxed gifts and misplaced cash envelopes during the reception rush, while RSVP headcounts break down when guests double-tap slow mobile forms.

**Digital Wedding Gift** handles the full flow:
1. **Register & Break Down Dream Goals**: Couples register their wedding and configure goals — **Build Our Dream House** (`₹15L`, 5 steps), **Honeymoon Trip** (`₹3L`, 4 steps), **Buy Our New Family Car** (`₹12L`, 4 steps), or custom goals — broken down into small step-by-step sub-budgets (`goal_steps` table).
2. **Generate a Venue QR Scanner**: Registration automatically produces a downloadable/printable QR code (`/dashboard/qr-kit`) linking to `/w/[slug]` plus a **Simulate Guest Scan** preview and WhatsApp share text.
3. **One Guest Scan Page (`/w/[slug]`)**: Displays bride & groom photos (with lightbox), optional **YouTube Live embed** + live blessing ticker, dream goals and individual small-step funding buttons, masked bank transfer details, and a live `upi://pay` QR code.
4. **Atomic Step + Parent Goal Updates**: Contributing to a specific step atomically locks and increments **both** `goal_steps.collected_amount` and `registry_goals.collected_amount` (`with_for_update()`), while never exposing `full_account_number` in public endpoints.
5. **Idempotent Guest RSVPs**: A PostgreSQL `rsvps` table enforces `UNIQUE(request_id)` so 4 simultaneous retry submissions produce exactly 1 row (`201` created, `200` idempotent replay, `409` on conflicting payload).

---

## Screenshots (Local Full-Stack Build)

| Guest Scan Page (`/w/priya-and-rohit`) | Auto-Generated QR Scanner (`/dashboard/qr-kit`) |
|---|---|
| ![Guest Dream Goals](docs/screenshots/guest-goals.png) | ![QR Kit](docs/screenshots/qr-kit.png) |

| Live UPI QR & Step Contribution Modal | Mobile View (`390×844`) |
|---|---|
| ![UPI Contribute Modal](docs/screenshots/contribute-upi.png) | ![Mobile Goals](docs/screenshots/mobile-goals.png) |

---

## Application Routes

| Route | Purpose |
|---|---|
| `/auth` | Couple OTP login (demo phone `+919876543210`, OTP `123456`) |
| `/setup` | 3-step registration wizard: wedding profile/photos/YouTube live → dream goals & small steps → UPI/bank details |
| `/dashboard` | Contribution overview, `1.5%` platform fee breakdown, net payout & ledger |
| `/dashboard/goals` | Goal & small-step builder (`HOUSE`, `HONEYMOON`, `CAR`, `DOWNPAYMENT`, `CHARITY`, `CUSTOM`) |
| `/dashboard/qr-kit` | Downloadable PNG / printable QR stand, WhatsApp invite & guest scan simulator |
| `/dashboard/rsvps` | Organizer RSVP tracker, filters, and CSV export |
| `/dashboard/payout` | Masked bank details & UPI ID setup |
| `/dashboard/thank-you` | CSV export & 1-click WhatsApp thank-you notes |
| `/w/[slug]` | Public QR destination: Dream Goals & Steps, Photos, Live Wedding, RSVP, Guest Book |
| `/w/[slug]/live` | Full-screen venue reception blessing wall |

---

## Fee Transparency

- **Platform Convenience Fee**: `1.5%` deducted from payout ledger.
- **Optional Gateway Fee Coverage**: Guests may toggle the `2%` gateway fee pass-through during checkout.

---

## Verified Test & QA Evidence (Local, `2026-12-24`)

- **Backend `pytest -v`**: **`21 passed in 0.49s`**
  - [test_api_endpoints.py](backend/tests/test_api_endpoints.py) — health, OTP auth, public view, goals CRUD, gift flow, webhook idempotency, analytics, CSV export
  - [test_rsvps.py](backend/tests/test_rsvps.py) — idempotent replay, 4 simultaneous retries (`0` duplicates), `409` conflicting payload, validation, dashboard filters & CSV
  - [test_wedding_journey.py](backend/tests/test_wedding_journey.py) — templates (`house`, `honeymoon`, `car`), couple registration, masked bank check, direct step funding incrementing both step and parent goal
  - [test_ai_concierge.py](backend/tests/test_ai_concierge.py) — RAG recommendations & cultural blessing generator
- **Frontend build**: `next build` succeeded cleanly (Next.js `16.4.6` Turbopack, TypeScript `0` errors)
- **Playwright E2E customer QA**: **`22/22 passed`**, `0` console errors, `0` page errors (`step_delta=5024.5, goal_delta=5024.5`, `4/4 deduplicated` RSVP retries, mobile `390×844` `overflow=False`).

### Before vs After Benchmarks ([before_after_wedding_bench.json](backend/benchmarks/results/before_after_wedding_bench.json))

Run locally with `python backend/benchmarks/before_after_bench.py` (disposable PostgreSQL 16 tables, cleaned up automatically):

| Experiment | Before | After | Delta |
|---|---|---|---|
| **RSVP retries (`20` guests × `4` simultaneous = `80` reqs)** | `80` rows (`60` duplicates) | `20` rows (`0` duplicates) | **`100%` duplicates eliminated** |
| **Ledger query (`20,000` rows, `200` weddings)** | `1.747 ms` P50 (`2.095 ms` P95) | **`0.147 ms` P50** (`0.234 ms` P95) | **`91.6%` faster (`11.88×`)** |
| **PostgreSQL `EXPLAIN ANALYZE` execution** | `1.504 ms` | **`0.025 ms`** | **`98.3%` lower execution time** |

---

## Tech Stack

- **Frontend**: Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, `qrcode.react`, `canvas-confetti`, `lucide-react`
- **Backend**: FastAPI (Python 3.14), Async SQLAlchemy 2.0, `asyncpg`, Pydantic
- **Database**: PostgreSQL 16 (`weddings`, `registry_goals`, `goal_steps`, `gifts`, `rsvps`, `webhook_events`)
- **CI**: GitHub Actions (`.github/workflows/ci.yml`)

---

## Quickstart (Local Full Stack)

```bash
git clone https://github.com/tejashr0716/digital-shagun-wedding-registry.git
cd digital-shagun-wedding-registry
```

### 1. Database
```bash
psql -U "$(whoami)" -d postgres -c "CREATE DATABASE wedding_platform;"
psql -U "$(whoami)" -d wedding_platform -v ON_ERROR_STOP=1 -f backend/schema.sql
```

### 2. Backend & Tests
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python -m app.seed   # Seeds Priya & Rohit + 3 dream goals (13 steps) + 10 gifts + 6 RSVPs
pytest -v            # Expect: 21 passed
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Frontend
```bash
cd ../frontend
npm install
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run build
NEXT_PUBLIC_API_URL=http://127.0.0.1:8000 npm run start -- -p 3000 -H 127.0.0.1
```

Then visit `http://127.0.0.1:3000/setup` (register a wedding & generate QR) or `http://127.0.0.1:3000/w/priya-and-rohit` (seeded demo).

## License
MIT License. Built by [Tejas H R](https://github.com/tejashr0716).
