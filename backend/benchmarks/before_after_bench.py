"""
Reproducible Before-vs-After Benchmark for Digital Wedding Gift.
1. RSVP Idempotency: Unprotected table vs UNIQUE(request_id) + ON CONFLICT DO NOTHING
   under 20 guests × 4 simultaneous retry bursts (80 concurrent inserts).
2. Wedding Ledger Query: Full Seq Scan vs composite index (wedding_id, payment_status)
   on a disposable 20,000-row table using PostgreSQL EXPLAIN ANALYZE.

Uses disposable bench_* tables inside wedding_platform and drops them on exit.
"""
import asyncio
import json
import os
import statistics
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
import asyncpg


DSN = os.getenv("DATABASE_URL", "postgresql://localhost:5432/wedding_platform")
OUT = Path(__file__).parent / "results" / "before_after_wedding_bench.json"


def pct(vals, p):
    s = sorted(vals)
    idx = min(len(s) - 1, max(0, int(round((p / 100.0) * (len(s) - 1)))))
    return round(s[idx], 3)


async def bench_rsvp_idempotency(pool):
    async with pool.acquire() as conn:
        await conn.execute("DROP TABLE IF EXISTS bench_rsvps_no_unique, bench_rsvps_unique;")
        await conn.execute("""
            CREATE TABLE bench_rsvps_no_unique (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                request_id VARCHAR(100) NOT NULL,
                guest_name VARCHAR(120) NOT NULL,
                party_size INT NOT NULL
            );
            CREATE TABLE bench_rsvps_unique (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                request_id VARCHAR(100) UNIQUE NOT NULL,
                guest_name VARCHAR(120) NOT NULL,
                party_size INT NOT NULL
            );
        """)

    guests = [(f"req_{i:03d}_{uuid.uuid4().hex[:6]}", f"Guest {i}", 2) for i in range(20)]

    async def insert_naive(req_id, name, size):
        async with pool.acquire() as c:
            await c.execute(
                "INSERT INTO bench_rsvps_no_unique (request_id, guest_name, party_size) VALUES ($1,$2,$3)",
                req_id, name, size,
            )

    async def insert_idempotent(req_id, name, size):
        async with pool.acquire() as c:
            row = await c.fetchval(
                """INSERT INTO bench_rsvps_unique (request_id, guest_name, party_size)
                   VALUES ($1,$2,$3)
                   ON CONFLICT (request_id) DO NOTHING
                   RETURNING id""",
                req_id, name, size,
            )
            return "created" if row else "deduped"

    # 4 simultaneous retry requests per guest (80 concurrent total)
    naive_tasks = [insert_naive(r, n, s) for r, n, s in guests for _ in range(4)]
    await asyncio.gather(*naive_tasks)

    idem_tasks = [insert_idempotent(r, n, s) for r, n, s in guests for _ in range(4)]
    idem_outcomes = await asyncio.gather(*idem_tasks)

    async with pool.acquire() as conn:
        before_rows = await conn.fetchval("SELECT COUNT(*) FROM bench_rsvps_no_unique")
        after_rows = await conn.fetchval("SELECT COUNT(*) FROM bench_rsvps_unique")
        before_dups = before_rows - 20
        after_dups = after_rows - 20
        await conn.execute("DROP TABLE IF EXISTS bench_rsvps_no_unique, bench_rsvps_unique;")

    return {
        "logical_guests": 20,
        "retries_per_guest": 4,
        "total_concurrent_requests": 80,
        "before_no_unique_constraint": {
            "rows_stored": before_rows,
            "duplicate_rows": before_dups,
        },
        "after_unique_request_id": {
            "rows_stored": after_rows,
            "duplicate_rows": after_dups,
            "created_responses": idem_outcomes.count("created"),
            "deduped_replays": idem_outcomes.count("deduped"),
        },
        "duplicate_reduction_pct": round((before_dups - after_dups) / before_dups * 100, 1) if before_dups else 0.0,
    }


async def bench_ledger_index(pool):
    target_wedding = str(uuid.uuid5(uuid.NAMESPACE_DNS, "bench-target-wedding"))
    async with pool.acquire() as conn:
        await conn.execute("DROP TABLE IF EXISTS bench_gifts;")
        await conn.execute("""
            CREATE TABLE bench_gifts (
                id BIGSERIAL PRIMARY KEY,
                wedding_id UUID NOT NULL,
                payment_status VARCHAR(20) NOT NULL,
                gross_amount NUMERIC(12,2) NOT NULL,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
        """)
        weddings = [target_wedding] + [str(uuid.uuid4()) for _ in range(199)]
        rows = [
            (weddings[i % 200], "SUCCESS" if i % 10 != 0 else "PENDING", float(501 + (i % 50) * 100))
            for i in range(20000)
        ]
        await conn.copy_records_to_table(
            "bench_gifts", records=rows, columns=["wedding_id", "payment_status", "gross_amount"]
        )
        await conn.execute("ANALYZE bench_gifts;")

        sql = """
            SELECT id, gross_amount FROM bench_gifts
            WHERE wedding_id = $1 AND payment_status = 'SUCCESS'
            ORDER BY id DESC LIMIT 20
        """

        plan_before_raw = await conn.fetchval(f"EXPLAIN (ANALYZE, FORMAT JSON) {sql}", target_wedding)
        plan_before = json.loads(plan_before_raw)[0]
        t_before = []
        for _ in range(100):
            t0 = time.perf_counter()
            await conn.fetch(sql, target_wedding)
            t_before.append((time.perf_counter() - t0) * 1000)

        await conn.execute("CREATE INDEX idx_bench_gifts_ws ON bench_gifts(wedding_id, payment_status, id DESC);")
        await conn.execute("ANALYZE bench_gifts;")

        plan_after_raw = await conn.fetchval(f"EXPLAIN (ANALYZE, FORMAT JSON) {sql}", target_wedding)
        plan_after = json.loads(plan_after_raw)[0]
        t_after = []
        for _ in range(100):
            t0 = time.perf_counter()
            await conn.fetch(sql, target_wedding)
            t_after.append((time.perf_counter() - t0) * 1000)

        await conn.execute("DROP TABLE IF EXISTS bench_gifts;")

    def node_type(plan_doc):
        p = plan_doc["Plan"]
        return p.get("Node Type") + (" -> " + p["Plans"][0].get("Node Type") if p.get("Plans") else "")

    med_before = round(statistics.median(t_before), 3)
    med_after = round(statistics.median(t_after), 3)
    return {
        "rows": 20000,
        "weddings": 200,
        "timed_iterations": 100,
        "before_no_index": {
            "plan": node_type(plan_before),
            "explain_execution_ms": round(plan_before["Execution Time"], 3),
            "p50_ms": med_before,
            "p95_ms": pct(t_before, 95),
        },
        "after_composite_index": {
            "plan": node_type(plan_after),
            "explain_execution_ms": round(plan_after["Execution Time"], 3),
            "p50_ms": med_after,
            "p95_ms": pct(t_after, 95),
        },
        "p50_latency_reduction_pct": round((med_before - med_after) / med_before * 100, 1) if med_before else 0.0,
        "speedup_x": round(med_before / med_after, 2) if med_after else 0.0,
    }


async def main():
    OUT.parent.mkdir(parents=True, exist_ok=True)
    pool = await asyncpg.create_pool(DSN, min_size=10, max_size=25)
    try:
        rsvp = await bench_rsvp_idempotency(pool)
        ledger = await bench_ledger_index(pool)
    finally:
        await pool.close()

    report = {
        "benchmark": "DIGITAL_WEDDING_GIFT_BEFORE_AFTER",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "environment": "local macOS PostgreSQL 16 (disposable tables)",
        "rsvp_idempotency": rsvp,
        "ledger_query_index": ledger,
    }
    OUT.write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
