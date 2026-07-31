#!/usr/bin/env python3
"""Create data/metrics.db and data/ledger.db from data/schema.sql.

Idempotent: safe to run on every session boot and in CI. Everything in schema.sql is
IF NOT EXISTS / INSERT OR IGNORE, so re-running never destroys data.

The schema file is one document with "-- @db: <name>" section markers; each section is
applied to data/<name>.db.

Usage:
    python3 scripts/init_db.py                 # build into ./data
    python3 scripts/init_db.py --data-dir DIR  # build elsewhere (tests, CI scratch)
    python3 scripts/init_db.py --check         # verify only; exit 1 if a table is missing

Stdlib only, by design: this must run on a bare runner before anything else exists.
"""

from __future__ import annotations

import argparse
import re
import sqlite3
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATA_DIR = REPO_ROOT / "data"
SCHEMA_PATH = DEFAULT_DATA_DIR / "schema.sql"

SECTION_RE = re.compile(r"^--\s*@db:\s*(\w+)\s*$", re.MULTILINE)

# What a healthy database looks like; used by --check and by the post-build verification.
EXPECTED = {
    "metrics": {"units", "metrics_daily", "unit_margin_daily"},
    "ledger": {"ledger", "unapproved_outflows"},
}


def split_sections(schema_sql: str) -> dict[str, str]:
    """Split schema.sql into {db_name: sql} using the '-- @db: name' markers."""
    matches = list(SECTION_RE.finditer(schema_sql))
    if not matches:
        raise SystemExit(f"no '-- @db:' section markers found in {SCHEMA_PATH}")

    sections: dict[str, str] = {}
    for i, match in enumerate(matches):
        name = match.group(1)
        start = match.end()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(schema_sql)
        sections[name] = sections.get(name, "") + schema_sql[start:end]
    return sections


def objects_in(conn: sqlite3.Connection) -> set[str]:
    rows = conn.execute(
        "SELECT name FROM sqlite_master WHERE type IN ('table','view')"
    ).fetchall()
    return {row[0] for row in rows}


def build(data_dir: Path, check_only: bool = False) -> int:
    if not SCHEMA_PATH.exists():
        raise SystemExit(f"schema not found: {SCHEMA_PATH}")

    sections = split_sections(SCHEMA_PATH.read_text(encoding="utf-8"))
    unknown = set(sections) - set(EXPECTED)
    if unknown:
        raise SystemExit(f"schema declares unknown database(s): {sorted(unknown)}")

    data_dir.mkdir(parents=True, exist_ok=True)
    failures: list[str] = []

    for name, sql in sections.items():
        db_path = data_dir / f"{name}.db"

        if check_only and not db_path.exists():
            failures.append(f"{db_path} does not exist")
            continue

        with sqlite3.connect(db_path) as conn:
            conn.execute("PRAGMA foreign_keys = ON")
            if not check_only:
                conn.executescript(sql)
                conn.commit()

            present = objects_in(conn)
            missing = EXPECTED[name] - present
            if missing:
                failures.append(f"{db_path}: missing {sorted(missing)}")
            else:
                verb = "checked" if check_only else "ready"
                print(f"{verb}: {db_path} ({len(present)} objects)")

    if failures:
        for failure in failures:
            print(f"FAIL {failure}", file=sys.stderr)
        return 1
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument(
        "--data-dir", type=Path, default=DEFAULT_DATA_DIR,
        help="directory to create the .db files in (default: ./data)",
    )
    parser.add_argument(
        "--check", action="store_true",
        help="verify existing databases instead of creating them",
    )
    args = parser.parse_args()
    return build(args.data_dir.resolve(), check_only=args.check)


if __name__ == "__main__":
    raise SystemExit(main())
