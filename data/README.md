# /data — the only place numbers come from

**The rule:** every agent-facing number is a query. If a figure is not returned by a query
against `metrics.db` or `ledger.db`, an agent may not put it in a report, a PR description,
a decision entry, or a store listing.

This is not bureaucracy — it is the single highest-leverage finding in the research base.
Project Vend's agent priced below cost because cost was a *guess*; adding a cost-query tool
largely eliminated the failure (research/03 §1). Agents hallucinate precisely where you make
them estimate instead of query, so the toolset is designed so the guessing path does not
exist.

Both databases are **gitignored**. They are rebuilt from `schema.sql`, and their contents
come from ingest. What is in git is the schema, the scripts, and the reports derived from
queries — the audit trail, not the mutable state.

## Files

| File | What it is |
|---|---|
| `schema.sql` | One document, two databases, routed by `-- @db:` section markers |
| `metrics.db` | `units`, `metrics_daily`, `unit_margin_daily` (view) — gitignored |
| `ledger.db` | `ledger`, `unapproved_outflows` (view) — gitignored |

Build or verify:

```bash
python3 scripts/init_db.py           # idempotent; safe on every boot
python3 scripts/init_db.py --check   # exit 1 if a table or view is missing
```

## `units` — the registry

One row per thing the company produces, for its whole life.
`unit_id` (stable), `type` (`actor` | `page` | `alert_product` | `dataset` | `org`), `slug`,
`created_at`, `status` (`draft` | `published` | `paused` | `unpublished` | `retired`),
`niche`, `platform`, `notes`.

A unit is registered **before** it is published. `niche` is not decoration: the v3 thesis is
that carefully chosen underserved niches beat volume (PLAN §3), and H3 is tested by grouping
this column.

## `metrics_daily` — the fact table

**One row per unit per day.** Columns: `unit_id`, `unit_type`, `date`, `users`, `runs`,
`failed_runs`, `revenue_usd`, `compute_cost_usd`, `production_cost_usd`, `platform`, `notes`.

Three things about it are load-bearing:

1. **Costs sit next to revenue.** Contribution margin per unit is the Builder's KPI, never
   units shipped (PLAN §4 / research/03 §4). Without the cost columns an agent ships
   infinite negative-margin units and reports "progress".
2. **`failed_runs` is a first-class column**, because the `actor_health` circuit breaker
   reads it directly (>20% failure over 48h with auto-repair unable to fix → auto-unpublish
   and page the founder).
3. **Missing data must look missing.** Ingest writes no row when a platform returns
   nothing; it never writes a zero row. A fabricated flat line is worse than a gap.

`production_cost_usd` is written by *us* (agent token cost), never overwritten by ingest.
`compute_cost_usd` is written by *ingest* (platform metering), never estimated by an agent.

`unit_id='org'` carries company overhead: every session appends its token cost there via
`scripts/session_cost.py`, accumulating into that day's single row.

## `ledger` — every dollar

`id`, `date`, `direction` (`in`/`out`), `amount_usd` (always positive; the sign lives in
`direction`), `counterparty`, `idempotency_key` **UNIQUE**, `approval_ref`, `memo`,
`created_at`.

- **`idempotency_key` is UNIQUE by design.** Paying the same invoice twice is a documented
  agent failure mode; a retried job with the same key is a no-op, enforced by the schema
  rather than by agent care.
- **`approval_ref`** points at the human approval (PR or issue URL). The
  `unapproved_outflows` view lists outbound rows without one; the Supervisor checks it
  weekly and **it should always be empty**.
- **`counterparty` must appear in `config/allowlist.yml`.** Agents read that file; only
  humans append to it. Hallucinated counterparties are how vending-machine agents paid
  fake invoices.
- Corrections are **reversing rows**, never `UPDATE`s. History is evidence.

## Queries agents actually use

```sql
-- Contribution margin per actor, last 30 days (the Builder's KPI)
SELECT unit_id,
       SUM(revenue_usd)                                              AS revenue,
       SUM(compute_cost_usd + production_cost_usd)                   AS cost,
       SUM(revenue_usd - compute_cost_usd - production_cost_usd)     AS margin
FROM metrics_daily
WHERE unit_type = 'actor' AND date >= date('now', '-30 day')
GROUP BY unit_id
ORDER BY margin DESC;

-- Circuit breaker: actor_health (>20% failure over 48h, min 20 runs)
SELECT unit_id,
       SUM(runs)                                    AS runs,
       SUM(failed_runs) * 1.0 / NULLIF(SUM(runs),0) AS fail_rate
FROM metrics_daily
WHERE unit_type = 'actor' AND date >= date('now', '-2 day')
GROUP BY unit_id
HAVING runs >= 20 AND fail_rate > 0.20;

-- Circuit breaker: compute_margin (cost > revenue for 14 days)
SELECT unit_id, SUM(revenue_usd) AS rev, SUM(compute_cost_usd) AS cost
FROM metrics_daily
WHERE unit_type = 'actor' AND date >= date('now', '-14 day')
GROUP BY unit_id HAVING cost > rev;

-- Org burn vs revenue this month (PLAN §5 org kill criterion)
SELECT SUM(CASE WHEN unit_id = 'org' THEN production_cost_usd ELSE 0 END) AS org_tokens,
       SUM(compute_cost_usd)                                              AS compute,
       SUM(revenue_usd)                                                   AS revenue
FROM metrics_daily
WHERE date >= date('now', 'start of month');

-- H3: MAU by publish-week cohort (cohorting is non-negotiable — averages hide divergence)
SELECT strftime('%Y-W%W', u.created_at) AS cohort,
       COUNT(DISTINCT m.unit_id)        AS actors,
       AVG(m.users)                     AS avg_users
FROM metrics_daily m JOIN units u ON u.unit_id = m.unit_id
WHERE m.unit_type = 'actor' AND m.date >= date('now', '-30 day')
GROUP BY cohort ORDER BY cohort;

-- Policy check: outbound money with no human approval. Must return zero rows.
SELECT * FROM unapproved_outflows;   -- ledger.db
```

## Scripts

| Script | Role | Notes |
|---|---|---|
| `scripts/init_db.py` | build/verify both DBs from `schema.sql` | idempotent, stdlib only |
| `scripts/session_cost.py` | book a session's token cost to `unit_id='org'` | run at the end of every agent session |
| `scripts/ingest_metrics.py` | daily platform ingest (adapters stubbed until signups) | writes nothing rather than guessing |
| `scripts/market_health.py` | monthly Apify pool-vs-catalog tripwire (H2) | reports, never decides |
