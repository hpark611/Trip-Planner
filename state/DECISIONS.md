# DECISIONS — append-only log

**Rules.** Append only; never edit or delete a past entry. A decision that turned out wrong
gets a NEW entry that reverses it, citing the old ID. Every material decision — strategy,
pricing, a unit published or retired, a limit proposed, a counterparty added — lands here
with the same four fields. Agents append; they never rewrite history. Money-adjacent and
cap-adjacent entries must be `status: proposed` until a human merges the PR that approves
them.

**Entry format**

```
## D-00N — <one-line decision> · YYYY-MM-DD · <author: founder | agent:role> · status: <decided|proposed|reversed>
**Decision.** What is now true.
**Rationale.** One paragraph. What evidence, what alternative was rejected, what it costs.
**Reversal.** Concrete steps to undo, and the observation that should trigger them.
```

---

## D-001 — Found the company as a repo that automates a consumer cash-flow business on existing GTM rails · 2026-07-31 · founder + agent:research · status: decided

**Decision.** The company is a git repo operated by scheduled agent sessions. v1 picked two
engines: a web-game factory shipping to CrazyGames (beachhead) and travel data tools on
Travelpayouts/Viator (compounding asset). The org pattern — cron sessions booting cold from
durable state, sequential specialists rather than a peer committee, a read-only Analyst,
human gates on money/accounts/volume — was fixed here and has not changed since.

**Rationale.** Three research reports (rails, distribution, agent-org) converged on the same
three refinements: produce *products* not content (every channel rewarding raw content volume
is dead for automation); distribution not production is the binding constraint (no verified
fully-agent-run business exists, and every documented failure stalled on distribution); and
the org must be bounded cron sessions, because Vending-Bench's core finding is long-horizon
coherence collapse uncorrelated with context size. Games ranked first on the only axis that
mattered for a first engine — a channel commercially obliged to route its own audience to
new titles, with feedback in days. Travel ranked as the compounding asset because
Travelpayouts and Viator were the last zero-gate supply rails standing.

**Reversal.** Superseded in part by D-002. The v1 plan text is preserved in git
(`git show 0efaf0f:PLAN.md`); the org architecture from this entry is still in force and
reversing it would mean abandoning the cron/PR/human-gate model in CLAUDE.md.

---

## D-002 — Pivot the engine from games+travel to a data-plumbing factory · 2026-07-31 · founder + agent:research · status: decided

**Decision.** Replace the two v1 engines with one competence sold on three surfaces:
(1) an Apify Actor portfolio as the beachhead, (2) a niche consumer/B2B surface built from
the same collectors, (3) accumulating proprietary datasets. Games and travel move to the
bench — kept warm, not built. Directory layout adds `/actors`, `/alerts`, `/datasets`.

**Rationale.** The founder challenged v1 for anchoring on their own two examples, so two
divergent research passes evaluated ~30 further models against the abstract thesis. Every
survivor shared one competence: building and continuously maintaining data plumbing —
collectors, normalisers, change detectors, alerting spines. Schema-unstable feeds and
long-tail enumeration defeat human operators economically and suit agents natively, and one
artifact class monetises on several surfaces at once (sold to developers, powering consumer
surfaces, compounding into datasets). Apify won the beachhead slot on time-to-first-dollar
(days–weeks), self-serve publishing with no AI-content policy, per-SKU telemetry, and MCP
exposure. Games were demoted because "distinct personality and polish" is a harder
automation problem than data correctness and shares no competence with the rest.

**Reversal.** If the Apify diligence or the auto-repair gate fails (see D-003 tripwires),
reweight to the alerting surface; if the whole data-plumbing thesis fails, the v1 games plan
is intact in git (`git show 0efaf0f:PLAN.md`) and research reports 01–02 still hold. Trigger:
median active-actor revenue below token+compute cost, or the auto-repair gate missing 70%.

---

## D-003 — Adopt v3 after the TAM ceiling study: Apify beachhead confirmed, job boards demoted, permits/SLED as the aggressive wedge, ≥50% revenue off-platform by month 18 · 2026-07-31 · founder + agent:research · status: decided

**Decision.** Four changes to v2. (a) **Apify is confirmed** as the path to $10k/mo, at
~70–75% confidence, requiring a top-10–30 developer rank — with a monthly tripwire on the
payout pool. (b) **Job boards are demoted** from an owned surface to a customer segment: we
sell ATS data tools to the ~50,000 existing boards and recruiters, and run none ourselves.
(c) The aggressive recurring bet becomes **permit/license monitoring first, SLED + grants
second, federal opportunities only as a feature** — never the headline. (d) A dated mandate:
**≥50% of revenue off-platform by month 18** via an own-brand data API / DaaS.

**Rationale.** Two ceiling-evidence TAM studies (research report 06) measured what the top of
each market actually pays rather than what the market is "worth". Apify's payout pool is
~$12M/yr and growing, with top independents above $10k MRR and a documented solo off-platform
API at $10k MRR in 12 months — but the catalog grew 6.75x in nine months while the pool grew
only 1.7x, which is why the tripwire exists and why production speed alone is worthless. Job
boards showed a P90 board at $2.25k/mo and a no-sales ceiling of $3–5k/mo, against a
collapsing channel (Indeed feed lockout, AI-search traffic declines, postings −36%) — an
aggressive bet there needs a sales function we will not have. Federal-opportunity alerts are
already commoditised (15+ automated clones) and DOGE-exposed, whereas permit/license
monitoring has proven $19–300/mo pricing with roughly three automated entrants, and SLED's
90,000+ fragmented jurisdictions are exactly the coverage problem humans cannot afford and
agents can. The off-platform mandate prices Apify counterparty risk: ~$3.5M raised ever
against ~$12M/yr paid out.

**Reversal.** Each leg reverses independently. (a) If the pool tripwire fires (pool <5%/mo
while catalog >10%/mo — `apify_pool_tripwire` in config/limits.yml), cap the portfolio and
reweight. (b) Job boards return as an owned surface only with evidence of a working sales
motion. (c) If a wedge gets <10 paying subscribers in 8 weeks, switch to the next wedge on
the same spine; <10 across both by month 6 → freeze and keep the free tier as a list-builder.
(d) The off-platform mandate is a date, not a law: if Surface 1 is compounding hard at month
15, the founder may re-date it here in a new entry rather than starve the beachhead.

---

## D-004 — Scaffold the Phase 0 chassis; agents boot from state and query for every number · 2026-07-31 · agent:builder · status: decided

**Decision.** Create the company chassis: `README.md`, `CLAUDE.md` (standing operating
procedure with per-role checklists), `/config` (human-only allowlist, budgets, limits),
`/state` (this log, BRIEF, HYPOTHESES), `/data` (schema for the metrics fact table, ledger
and units registry) plus `scripts/init_db.py` and `scripts/session_cost.py`, and
`.github/workflows/` cron skeletons that are **`workflow_dispatch`-only** with their
schedules commented out pending founder review. Starting posture: $0 autonomous spend,
5 new actors/week, 15-actor cap until the auto-repair gate passes, 100% human review of the
first 10 units.

**Rationale.** The cleanest intervention→outcome pair in the whole research base is Project
Vend's: below-cost pricing happened because cost was a guess, and adding a cost-query tool
largely eliminated it. So the chassis is designed so the guessing path does not exist —
metrics.db and ledger.db land before the first unit does, and session cost accounting is
wired from day one rather than retrofitted after margins go negative. Schedules ship
disabled because an unreviewed cron that can open PRs is a spend and reputation surface
before the founder has even signed off on v3.

**Reversal.** Delete or ignore the workflows (they cannot fire until a human uncomments the
`schedule:` blocks). Config values are edited by the founder in place; the DBs rebuild from
`data/schema.sql` at any time. Trigger for revisiting the caps: the auto-repair gate result,
recorded as its own entry here.
