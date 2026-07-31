#!/usr/bin/env python3
"""Monthly market-health monitor — plain code, no LLM (PLAN §4).

Snapshots the public Apify store and compares payout-pool growth against catalog growth.
This is the H2 tripwire: pool <5%/mo while catalog >10%/mo means the beachhead thesis is
broken and the founder is paged for a strategy review. A thesis-level call is never an
agent decision, so this script only ever measures and reports.

Snapshots land in /datasets/market-health/apify-store-YYYY-MM-DD.json; the report lands in
/reports/market-health-YYYY-MM.md. Both are committed by a PR, never pushed to main.

STATUS: the store fetch is a stub until the founder confirms the Phase 0 Apify diligence
(BRIEF KR 2.1). With no snapshot data the script writes a report that says so — it never
invents a growth rate.

Usage:
    python3 scripts/market_health.py                # snapshot + report for this month
    python3 scripts/market_health.py --report-only  # rebuild the report from snapshots
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
SNAPSHOT_DIR = REPO_ROOT / "datasets" / "market-health"
REPORT_DIR = REPO_ROOT / "reports"

STORE_URL = "https://api.apify.com/v2/store"  # public, no auth required
POOL_TRIPWIRE = 0.05     # monthly payout-pool growth floor
CATALOG_TRIPWIRE = 0.10  # monthly catalog growth ceiling that makes the floor bite


def fetch_store_snapshot() -> dict | None:
    """Page through the public store listing and record the catalog + earnings shape.

    TODO(phase-0/1): implement with urllib against STORE_URL, paginating on limit/offset,
    recording per-actor: name, username, stats.totalUsers, pricing model, and any exposed
    earnings signal. Store the raw payload so later months can be re-derived.
    Returns None until implemented, so no fabricated numbers can enter the report.
    """
    return None


def load_snapshots() -> list[dict]:
    if not SNAPSHOT_DIR.exists():
        return []
    snapshots = []
    for path in sorted(SNAPSHOT_DIR.glob("apify-store-*.json")):
        try:
            snapshots.append(json.loads(path.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            print(f"WARN unreadable snapshot: {path}")
    return snapshots


def growth(previous: float | None, current: float | None) -> float | None:
    if previous in (None, 0) or current is None:
        return None
    return (current - previous) / previous


def build_report(snapshots: list[dict], month: str) -> str:
    lines = [
        f"# Market health — {month}",
        "",
        "Plain-code monitor (PLAN §4). Tripwire H2: Apify payout pool <5%/mo while catalog",
        ">10%/mo → thesis broken, page the founder for a strategy review.",
        "",
    ]

    if len(snapshots) < 2:
        lines += [
            "## Status: insufficient data",
            "",
            f"Snapshots on file: {len(snapshots)}. Two consecutive monthly snapshots are",
            "needed before any growth rate exists. **No growth rate is reported here",
            "because none can be computed** — an estimated rate would be worse than none.",
            "",
            "Next action: complete BRIEF KR 2.1 (Apify store API pull) and implement",
            "`fetch_store_snapshot()` in scripts/market_health.py.",
        ]
        return "\n".join(lines) + "\n"

    previous, current = snapshots[-2], snapshots[-1]
    pool_growth = growth(previous.get("payout_pool_usd"), current.get("payout_pool_usd"))
    catalog_growth = growth(previous.get("actor_count"), current.get("actor_count"))

    def pct(value: float | None) -> str:
        return "n/a" if value is None else f"{value * 100:.1f}%"

    tripped = (
        pool_growth is not None and catalog_growth is not None
        and pool_growth < POOL_TRIPWIRE and catalog_growth > CATALOG_TRIPWIRE
    )

    lines += [
        "| Metric | Previous | Current | MoM |",
        "|---|---|---|---|",
        f"| Payout pool (USD) | {previous.get('payout_pool_usd')} | "
        f"{current.get('payout_pool_usd')} | {pct(pool_growth)} |",
        f"| Catalog (actors) | {previous.get('actor_count')} | "
        f"{current.get('actor_count')} | {pct(catalog_growth)} |",
        "",
        f"**Tripwire: {'FIRED — page the founder' if tripped else 'not fired'}**",
        "",
        "Conservation check (H2): confirm pool growth is not concentrated in house actors",
        "or the top 5 developers. A healthy total with a worsening distribution is a fail.",
    ]
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--report-only", action="store_true",
                        help="skip the fetch; rebuild the report from stored snapshots")
    args = parser.parse_args()

    today = dt.datetime.now(dt.timezone.utc).date()

    if not args.report_only:
        snapshot = fetch_store_snapshot()
        if snapshot is None:
            print("store fetch not implemented yet — no snapshot written")
        else:
            SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
            path = SNAPSHOT_DIR / f"apify-store-{today.isoformat()}.json"
            path.write_text(json.dumps(snapshot, indent=2), encoding="utf-8")
            print(f"wrote {path}")

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    report_path = REPORT_DIR / f"market-health-{today.strftime('%Y-%m')}.md"
    report_path.write_text(build_report(load_snapshots(), today.strftime("%Y-%m")),
                           encoding="utf-8")
    print(f"wrote {report_path}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
