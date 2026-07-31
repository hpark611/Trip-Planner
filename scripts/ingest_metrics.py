#!/usr/bin/env python3
"""Daily metrics ingest — plain code, no LLM. PLACEHOLDER adapters.

This is agent role #0: deterministic, full autonomy, because it makes no judgments. It
pulls yesterday's activity for every unit from its platform and upserts one row per unit
per day into data/metrics.db.

STATUS: the adapters are stubs. They are wired but return no rows until the founder has
completed the Phase 0 signups (config/allowlist.yml statuses flip to `approved`) and the
credentials exist as GitHub Actions secrets. Running this today is a clean no-op that
proves the plumbing, which is the point of shipping it now.

Rules this file must keep:
  * Never invent a number. A platform that returns nothing yields no row — not a zero row.
    Missing data must look missing, or the Analyst will report a fabricated flat line.
  * Requests to our own store/affiliate URLs are HEAD-only and never traverse redirects.
  * Costs are ingested, never estimated: compute_cost_usd comes from the platform.

Usage:
    python3 scripts/ingest_metrics.py                # ingest yesterday (UTC)
    python3 scripts/ingest_metrics.py --date 2026-08-05
    python3 scripts/ingest_metrics.py --dry-run      # print rows, write nothing
"""

from __future__ import annotations

import argparse
import datetime as dt
import os
import sqlite3
from dataclasses import dataclass, asdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
METRICS_DB = REPO_ROOT / "data" / "metrics.db"


@dataclass
class MetricRow:
    unit_id: str
    unit_type: str
    date: str
    users: int = 0
    runs: int = 0
    failed_runs: int = 0
    revenue_usd: float = 0.0
    compute_cost_usd: float = 0.0
    production_cost_usd: float = 0.0
    platform: str | None = None
    notes: str | None = None


# --------------------------------------------------------------------------- adapters


def fetch_apify(date: str) -> list[MetricRow]:
    """Apify: runs, failed runs, users, revenue and compute cost per actor.

    TODO(phase-1): call /v2/acts, /v2/actor-runs and the billing endpoints with
    APIFY_TOKEN. Map one actor -> one MetricRow. Failed runs come from run status, not
    from log parsing.
    """
    if not os.environ.get("APIFY_TOKEN"):
        return []
    raise NotImplementedError("Apify adapter not implemented yet (Phase 1)")


def fetch_rapidapi(date: str) -> list[MetricRow]:
    """RapidAPI: calls and revenue per listing. TODO(phase-1)."""
    if not os.environ.get("RAPIDAPI_KEY"):
        return []
    raise NotImplementedError("RapidAPI adapter not implemented yet (Phase 1)")


def fetch_stripe(date: str) -> list[MetricRow]:
    """Stripe: active subscriptions and recognised revenue per alert product.

    READ-ONLY key only. Any Stripe write is a money movement and is human-only
    (config/allowlist.yml). TODO(phase-2).
    """
    if not os.environ.get("STRIPE_READONLY_KEY"):
        return []
    raise NotImplementedError("Stripe adapter not implemented yet (Phase 2)")


ADAPTERS = {"apify": fetch_apify, "rapidapi": fetch_rapidapi, "stripe": fetch_stripe}


# ----------------------------------------------------------------------------- upsert


UPSERT = """
INSERT INTO metrics_daily
    (unit_id, unit_type, date, users, runs, failed_runs,
     revenue_usd, compute_cost_usd, production_cost_usd, platform, notes)
VALUES (:unit_id, :unit_type, :date, :users, :runs, :failed_runs,
        :revenue_usd, :compute_cost_usd, :production_cost_usd, :platform, :notes)
ON CONFLICT (unit_id, date) DO UPDATE SET
    users            = excluded.users,
    runs             = excluded.runs,
    failed_runs      = excluded.failed_runs,
    revenue_usd      = excluded.revenue_usd,
    compute_cost_usd = excluded.compute_cost_usd,
    platform         = excluded.platform,
    notes            = excluded.notes
"""
# production_cost_usd is deliberately NOT overwritten: it is booked by the agents that did
# the work (scripts/session_cost.py and per-unit build accounting), not by the platform.


def write_rows(db_path: Path, rows: list[MetricRow]) -> int:
    if not db_path.exists():
        raise SystemExit(f"{db_path} not found — run `python3 scripts/init_db.py` first.")
    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.executemany(UPSERT, [asdict(row) for row in rows])
        conn.commit()
    return len(rows)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    yesterday = (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=1)).strftime("%Y-%m-%d")
    parser.add_argument("--date", default=yesterday, help="ISO date to ingest (default: yesterday UTC)")
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--db", type=Path, default=METRICS_DB)
    args = parser.parse_args()

    rows: list[MetricRow] = []
    for name, adapter in ADAPTERS.items():
        fetched = adapter(args.date)
        print(f"{name}: {len(fetched)} row(s)")
        rows.extend(fetched)

    if not rows:
        print(f"no rows for {args.date} — no credentials configured, or no activity. "
              "Writing nothing (missing data must look missing).")
        return 0

    if args.dry_run:
        for row in rows:
            print(row)
        return 0

    print(f"upserted {write_rows(args.db, rows)} row(s) for {args.date}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
