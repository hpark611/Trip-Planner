-- The Factory — database schema
--
-- Two SQLite files are built from this one file. Sections are routed by the
-- "-- @db: <name>" markers below; scripts/init_db.py reads them and applies each section
-- to data/<name>.db. Everything is IF NOT EXISTS, so re-running is a no-op.
--
--   data/metrics.db  — what every unit did, per day. The only legitimate source of any
--                      number an agent puts in a report.
--   data/ledger.db   — every dollar in or out, with an idempotency key and an approval ref.
--
-- Rule: if a number is not in one of these files, an agent may not state it.

-- ===========================================================================
-- @db: metrics
-- ===========================================================================

-- Registry of every thing the company produces. One row per unit, forever.
CREATE TABLE IF NOT EXISTS units (
    unit_id    TEXT PRIMARY KEY,             -- stable id, e.g. 'actor-greenhouse-ats-feed'
    type       TEXT NOT NULL                 -- what kind of thing this is
               CHECK (type IN ('actor','page','alert_product','dataset','org')),
    slug       TEXT NOT NULL,                -- store/URL slug; unique per platform
    created_at TEXT NOT NULL,                -- ISO-8601 date the unit was first created
    status     TEXT NOT NULL DEFAULT 'draft' -- lifecycle
               CHECK (status IN ('draft','published','paused','unpublished','retired')),
    niche      TEXT,                         -- the underserved niche this targets
    platform   TEXT,                         -- 'apify' | 'rapidapi' | 'stripe' | 'own' | ...
    notes      TEXT                          -- review refs, provenance, repair history ptr
);

CREATE INDEX IF NOT EXISTS idx_units_type_status ON units (type, status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_units_platform_slug ON units (platform, slug);

-- The fact table: one row per unit per day. Everything else is a query over this.
-- Costs are as important as revenue: contribution margin per unit is the Builder's KPI,
-- and a NULL cost column is a defect, not a zero.
CREATE TABLE IF NOT EXISTS metrics_daily (
    unit_id             TEXT NOT NULL,
    unit_type           TEXT NOT NULL
                        CHECK (unit_type IN ('actor','page','alert_product','dataset','org')),
    date                TEXT NOT NULL,        -- ISO-8601 'YYYY-MM-DD' (UTC)
    users               INTEGER NOT NULL DEFAULT 0,   -- distinct users/subscribers that day
    runs                INTEGER NOT NULL DEFAULT 0,   -- executions / sessions / deliveries
    failed_runs         INTEGER NOT NULL DEFAULT 0,   -- feeds the actor_health breaker
    revenue_usd         REAL    NOT NULL DEFAULT 0.0, -- accrued, gross of platform share
    compute_cost_usd    REAL    NOT NULL DEFAULT 0.0, -- platform compute, CI, hosting
    production_cost_usd REAL    NOT NULL DEFAULT 0.0, -- amortised agent tokens + tools
    platform            TEXT,                          -- where this activity happened
    notes               TEXT,                          -- ingest provenance, anomalies
    PRIMARY KEY (unit_id, date),
    CHECK (failed_runs <= runs OR runs = 0),
    FOREIGN KEY (unit_id) REFERENCES units (unit_id)
);

CREATE INDEX IF NOT EXISTS idx_metrics_date ON metrics_daily (date);
CREATE INDEX IF NOT EXISTS idx_metrics_type_date ON metrics_daily (unit_type, date);

-- The org itself is a unit: session token cost is booked against it every day so that
-- overhead shows up in the same table as everything else (scripts/session_cost.py).
INSERT OR IGNORE INTO units (unit_id, type, slug, created_at, status, niche, platform, notes)
VALUES ('org', 'org', 'org', '2026-07-31', 'published', 'overhead', 'internal',
        'Agent session token/compute cost. One row per day in metrics_daily.');

-- Convenience view: contribution margin per unit per day. Agents should prefer this over
-- re-deriving margin by hand (the derivation is where arithmetic errors enter reports).
CREATE VIEW IF NOT EXISTS unit_margin_daily AS
SELECT
    m.unit_id,
    m.unit_type,
    m.date,
    m.revenue_usd,
    m.compute_cost_usd + m.production_cost_usd                       AS total_cost_usd,
    m.revenue_usd - m.compute_cost_usd - m.production_cost_usd       AS contribution_margin_usd,
    CASE WHEN m.runs > 0 THEN m.failed_runs * 1.0 / m.runs END       AS fail_rate,
    u.status,
    u.niche,
    u.platform
FROM metrics_daily m
LEFT JOIN units u ON u.unit_id = m.unit_id;

-- ===========================================================================
-- @db: ledger
-- ===========================================================================

-- Every dollar that moves. Append-only in practice: correct mistakes with a reversing row,
-- never an UPDATE. The UNIQUE idempotency_key is what makes a retried job safe — paying the
-- same invoice twice is a documented agent failure mode, so the schema forbids it.
CREATE TABLE IF NOT EXISTS ledger (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    date            TEXT NOT NULL,            -- ISO-8601 'YYYY-MM-DD' (UTC)
    direction       TEXT NOT NULL CHECK (direction IN ('in','out')),
    amount_usd      REAL NOT NULL CHECK (amount_usd > 0),  -- sign lives in `direction`
    counterparty    TEXT NOT NULL,            -- MUST appear in config/allowlist.yml
    idempotency_key TEXT NOT NULL UNIQUE,     -- e.g. 'apify-payout-2026-09'
    approval_ref    TEXT,                     -- PR/issue URL of the human approval
    memo            TEXT,
    created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ledger_date ON ledger (date);
CREATE INDEX IF NOT EXISTS idx_ledger_direction_date ON ledger (direction, date);

-- Outbound money with no approval_ref is a policy violation by construction. This view is
-- what the Supervisor's weekly check reads; it should always be empty.
CREATE VIEW IF NOT EXISTS unapproved_outflows AS
SELECT * FROM ledger
WHERE direction = 'out' AND (approval_ref IS NULL OR trim(approval_ref) = '');
