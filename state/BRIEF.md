# BRIEF — current strategy and active OKRs

**Owner:** founder (human). Agents READ this file; they do not set their own objectives.
**Horizon:** Month 1 (2026-07-31 → 2026-08-31) · **Plan reference:** [PLAN.md](../PLAN.md) v3, Phases 0–1
**Status:** v3 awaiting founder sign-off (PLAN §7). Everything below is scoped so that
Phase 0 work is useful under any of the v3 outcomes.

Every KR below is verifiable by a query against `data/metrics.db` or by a file existing in
this repo. If a KR cannot be checked mechanically, it is not a KR — it is a wish.

---

## Objective 1 — The chassis exists and every number has a home

The company is a repo. Before any unit ships, the repo must be able to answer "what did
this cost and what did it earn" without an agent guessing.

| KR | Target | Verification |
|---|---|---|
| 1.1 Scaffold complete | README, CLAUDE.md, /config ×3, /state ×3, /data schema, /scripts, workflows | files present on main |
| 1.2 Databases initialise clean from schema | `python3 scripts/init_db.py` idempotent, exit 0 | CI step in any workflow run |
| 1.3 Session cost accounting live | every agent session appends an `org` row | `SELECT count(*) FROM metrics_daily WHERE unit_id='org'` > 0 for each active day |
| 1.4 Founder signups done (~2h, human-only) | Apify, Stripe, RapidAPI (+ Travelpayouts/Viator optional) | `config/allowlist.yml` statuses flip to `approved` |
| 1.5 Cron workflows reviewed and enabled | schedules uncommented after founder review | `.github/workflows/*` diff merged by founder |

## Objective 2 — Verification sprint closed (PLAN §5 Phase 0)

Unverified high-stakes claims get chased before they become sunk cost.

| KR | Target | Verification |
|---|---|---|
| 2.1 Apify store API pull | real earnings distribution captured, snapshot stored | `/datasets/market-health/apify-store-YYYY-MM-DD.json` exists; findings in `/reports/` |
| 2.2 ATS ToS ×6 | Greenhouse, Lever, Ashby, Workable, Recruitee, Personio reviewed | `config/allowlist.yml` `tos_status: verified` (founder edit) |
| 2.3 Permit-data source inventory | city/county portals, Accela, OpenGov APIs catalogued | `/reports/permit-source-inventory.md` |
| 2.4 SLED procurement portal inventory | coverage estimate across jurisdictions | `/reports/sled-portal-inventory.md` |
| 2.5 HigherGov / Fed-Spend teardown | feature-gap table vs our planned wedge | `/reports/govcon-competitor-teardown.md` |

## Objective 3 — First units shipped in underserved niches (PLAN §5 Phase 1)

Niche selection and reliability, not volume. Cap is 15 published actors until the
auto-repair gate passes (`config/limits.yml`).

| KR | Target | Verification |
|---|---|---|
| 3.1 Actors published | 10–15, each in a niche justified by store-gap analysis | `SELECT count(*) FROM units WHERE type='actor' AND status='published'` |
| 3.2 Human review of first units | 100% for the first 10 | `units.notes` review ref + PR review record |
| 3.3 First paid runs | ≥1 actor with `revenue_usd > 0` on any day | `SELECT sum(revenue_usd) FROM metrics_daily WHERE unit_type='actor'` |
| 3.4 Contribution margin visible | every published actor has non-null cost columns | no NULL `compute_cost_usd`/`production_cost_usd` for published units |

## Objective 4 — The moat proves itself: auto-repair gate

This is the make-or-break of the whole v3 thesis (PLAN §1: "the auto-repair loop is not a
nice-to-have; it IS the moat"). Owned by the /factory workstream; tracked here.

| KR | Target | Verification |
|---|---|---|
| 4.1 Induced-breakage harness exists | ≥10 induced breakages of ≥3 distinct kinds | `/factory` test fixtures + run log |
| 4.2 Unattended fix rate | **≥70%** | `/reports/auto-repair-gate.md` with per-breakage outcomes |
| 4.3 Gate decision recorded | pass → cap raised; fail → cap at 15 and reweight to Surface 2/3 | entry in `state/DECISIONS.md` |

---

## Explicitly NOT in month 1

Running our own job boards (demoted in v3 — ATS data is sold as picks and shovels).
Surface 3 own-brand API. Any paid advertising. Any outbound contact. Games and travel
remain bench items; the travel dataset accumulator may run only if it costs ~$0.

## Founder's weekly loop (~30–60 min)

Read `/reports/weekly-*.md` → merge/reject agent PRs → update this BRIEF → spot-check 2
published units against their store listings and their `metrics_daily` rows.
