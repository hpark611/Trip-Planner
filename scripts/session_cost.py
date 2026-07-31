#!/usr/bin/env python3
"""Book one agent session's token cost against the org unit in data/metrics.db.

Every scheduled session ends by calling this. A session that exits without booking its
cost is a defect and the Supervisor reports it: unmeasured overhead is how a factory
quietly runs at negative margin while every unit-level report looks fine.

Costs ACCUMULATE into the single (unit_id='org', date) row, preserving the
one-row-per-unit-per-day invariant of metrics_daily.

Usage:
    python3 scripts/session_cost.py --tokens 128000 --role builder
    python3 scripts/session_cost.py --tokens 128000 --est-usd 0.94 --role analyst
    python3 scripts/session_cost.py --input-tokens 90000 --output-tokens 38000 --role growth

If --est-usd is omitted the cost is derived from config/budgets.yml
(cost_tracking.model_pricing_usd_per_mtok). Deriving is a fallback: pass the real number
from the session transcript when you have it.

Stdlib only. config/budgets.yml is read with a deliberately small parser (see _read_pricing)
so the scripts have no dependencies; the file is human-owned and never written here.
"""

from __future__ import annotations

import argparse
import datetime as dt
import re
import sqlite3
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
METRICS_DB = REPO_ROOT / "data" / "metrics.db"
BUDGETS_YML = REPO_ROOT / "config" / "budgets.yml"

FALLBACK_PRICING = {"default_input": 3.00, "default_output": 15.00}  # USD per Mtok

ROLES = ("builder", "analyst", "growth", "monetization", "supervisor", "ingest",
         "market-health", "ad-hoc")


def _read_pricing() -> dict[str, float]:
    """Pull model_pricing_usd_per_mtok out of config/budgets.yml without a YAML dep.

    Read-only. This script must never write to config/ — that file is human-only.
    """
    pricing = dict(FALLBACK_PRICING)
    if not BUDGETS_YML.exists():
        return pricing

    text = BUDGETS_YML.read_text(encoding="utf-8")
    block = re.search(
        r"model_pricing_usd_per_mtok:\s*\n((?:\s*(?:#.*)?\n|\s+\w+:\s*[\d.]+\s*\n)+)", text
    )
    if not block:
        return pricing
    for key, value in re.findall(r"^\s+(\w+):\s*([\d.]+)\s*$", block.group(1), re.MULTILINE):
        pricing[key] = float(value)
    return pricing


def estimate_usd(input_tokens: int, output_tokens: int) -> float:
    pricing = _read_pricing()
    return (
        input_tokens / 1_000_000 * pricing.get("default_input", 3.00)
        + output_tokens / 1_000_000 * pricing.get("default_output", 15.00)
    )


def book(db_path: Path, date: str, usd: float, note: str) -> tuple[float, int]:
    """Upsert the org row for `date`, accumulating cost and tokens. Returns new totals."""
    if not db_path.exists():
        raise SystemExit(
            f"{db_path} not found — run `python3 scripts/init_db.py` first."
        )

    with sqlite3.connect(db_path) as conn:
        conn.execute("PRAGMA foreign_keys = ON")
        conn.execute(
            """
            INSERT INTO metrics_daily
                (unit_id, unit_type, date, users, runs, failed_runs,
                 revenue_usd, compute_cost_usd, production_cost_usd, platform, notes)
            VALUES ('org', 'org', ?, 0, 1, 0, 0.0, 0.0, ?, 'internal', ?)
            ON CONFLICT (unit_id, date) DO UPDATE SET
                runs                = metrics_daily.runs + 1,
                production_cost_usd = metrics_daily.production_cost_usd + excluded.production_cost_usd,
                notes               = COALESCE(metrics_daily.notes || ' | ', '') || excluded.notes
            """,
            (date, round(usd, 6), note),
        )
        conn.commit()
        row = conn.execute(
            "SELECT production_cost_usd, runs FROM metrics_daily "
            "WHERE unit_id='org' AND date=?",
            (date,),
        ).fetchone()
    return float(row[0]), int(row[1])


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--tokens", type=int, default=0,
                        help="total tokens; split 70/30 input/output if the split is unknown")
    parser.add_argument("--input-tokens", type=int, default=None)
    parser.add_argument("--output-tokens", type=int, default=None)
    parser.add_argument("--est-usd", type=float, default=None,
                        help="actual session cost in USD; preferred over derivation")
    parser.add_argument("--role", default="ad-hoc", choices=ROLES,
                        help="which agent role ran this session")
    parser.add_argument("--date", default=None, help="ISO date (default: today, UTC)")
    parser.add_argument("--db", type=Path, default=METRICS_DB)
    parser.add_argument("--note", default="", help="optional extra note (PR link, run id)")
    args = parser.parse_args()

    if args.input_tokens is not None or args.output_tokens is not None:
        input_tokens = args.input_tokens or 0
        output_tokens = args.output_tokens or 0
    else:
        input_tokens = int(args.tokens * 0.7)
        output_tokens = args.tokens - input_tokens
    total_tokens = input_tokens + output_tokens

    if total_tokens <= 0 and args.est_usd is None:
        print("nothing to book: pass --tokens/--input-tokens/--output-tokens or --est-usd",
              file=sys.stderr)
        return 2

    usd = args.est_usd if args.est_usd is not None else estimate_usd(input_tokens, output_tokens)
    date = args.date or dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
    source = "measured" if args.est_usd is not None else "derived"
    note = f"{args.role}: {total_tokens} tok, ${usd:.4f} ({source})"
    if args.note:
        note += f" — {args.note}"

    day_total, sessions = book(args.db, date, usd, note)
    print(f"booked {args.role}: {total_tokens} tokens, ${usd:.4f}")
    print(f"org total for {date}: ${day_total:.4f} across {sessions} session(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
