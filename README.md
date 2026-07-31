# The Factory

**A git repository that is a business.** Scheduled agent sessions build and maintain data
plumbing — collectors, normalisers, change detectors, alerting spines — and sell it on
marketplaces, as APIs, and as subscription alerts. The founder is a weekly board meeting.

> Status: **Phase 0** — the chassis is built; the plan (v3) awaits founder sign-off.
> Nothing is scheduled yet: every workflow is manual-dispatch only until a human enables it.

The repository name is a fossil. It started as a trip planner, became a game factory, and
after two research passes became this. That history is intact in git and in
[`state/DECISIONS.md`](./state/DECISIONS.md) — which is the point of an append-only log.

---

## What the business actually is

One competence — **maintained data plumbing** — sold on three surfaces, sequenced by
time-to-cash ([PLAN.md](./PLAN.md) §3):

1. **Apify Actor portfolio** (weeks 1–6) — scrapers and feed monitors published to a
   marketplace with pay-per-result billing. Niche selection and reliability over volume:
   40 actors in underserved niches beat 500 in saturated ones.
2. **Permit / SLED / grants monitoring** (weeks 6–16) — one alerting spine, sold as
   $29–99/mo self-serve subscriptions. Permit and license monitoring first, because it has
   proven willingness-to-pay and roughly three automated competitors.
3. **Own-brand data API / DaaS** (months 6–18) — graduate the best-performing categories
   off the marketplace. Mandate: **≥50% of revenue off-platform by month 18.**

**Why this can work at all:** production is already commoditised everywhere we looked. The
axes a competitor cannot cheaply copy are maintenance-under-breakage at near-zero marginal
cost, coverage of fragmented long-tail sources no human team can afford, and measured
distribution mechanics. Which is why the auto-repair loop — an agent that detects a broken
collector, patches it, redeploys and verifies — is not a feature. It is the moat, and it has
a pre-committed gate: ≥70% unattended fix rate before the portfolio grows past 15 units.

**What we are honest about:** no credible case exists of a fully agent-run business making
meaningful verified revenue, and frontier agents captured only ~13–17% of available value in
the cleanest benchmark we have. The bet is that the *system* — bounded sessions, real
metrics, hard human gates — beats a raw agent. Every target in the plan is set below the
marketing-sourced figures in the research.

## How the repo-as-company works

Six ideas do all the work:

- **Cron sessions, not an always-on loop.** The best-documented agent failure is coherence
  decay over long horizons — and it is *not* fixed by a bigger context window. A session
  that boots cold from disk, does bounded work, writes back and exits cannot melt down over
  6,000 turns because it never has 6,000 turns.
- **Files and databases are the truth; conversation memory is disposable.** Every session
  starts by reading `/state` and querying `/data`.
- **Every decision-relevant number is a query, never an estimate.** The single cleanest
  intervention in the research: an agent priced below cost because cost was a guess, and a
  cost-query tool largely fixed it. Where an agent *can* guess, it will, and it will be wrong.
- **Agents propose; git merges; humans approve money and publishing.** Nightly jobs open
  pull requests. Nothing pushes to `main`.
- **Sequential specialists, not a peer committee.** Reads parallelise; writes do not. The
  agent that grades the work never produced it — the Analyst is read-only by design.
- **Limits are plain code, not agent judgment.** Publish caps, spend caps and circuit
  breakers live in `/config`, which agents may read and may never write.

The roster, cadences and the tools each role is allowed to touch:
[`.github/workflows/README.md`](./.github/workflows/README.md).

## Where things are

| Path | What it is | Start here if… |
|---|---|---|
| [`PLAN.md`](./PLAN.md) | The strategy, v3 — TAM evidence, surfaces, roadmap, kill criteria | you want to know what we are building and why |
| [`CLAUDE.md`](./CLAUDE.md) | Standing operating procedure: boot sequence, the non-negotiable rules, per-role checklists | you are an agent, or you want to see the guardrails |
| [`/research`](./research) | Six evidence reports (rails, distribution, agent orgs, marketplaces, verticals, TAM ceilings) | you want the citations behind a claim |
| [`/state`](./state) | [`BRIEF.md`](./state/BRIEF.md) (current OKRs) · [`DECISIONS.md`](./state/DECISIONS.md) (append-only log) · [`HYPOTHESES.md`](./state/HYPOTHESES.md) (open bets + readout dates) | you want to know what is true *right now* |
| [`/config`](./config) | **HUMAN-ONLY.** `allowlist.yml` · `budgets.yml` · `limits.yml` | you want to change what agents are allowed to do |
| [`/data`](./data) | `schema.sql` + the metrics and ledger databases — see [`data/README.md`](./data/README.md) | you want a number |
| `/factory` | Actor templates, build/test/deploy pipeline, the auto-repair loop | you want to see how units get made |
| `/actors`, `/alerts`, `/datasets` | Published units and accumulated data | you want the products themselves |
| [`/reports`](./reports) | Analyst dailies, Supervisor weeklies, proposals, teardowns | you want to know how it is going |
| [`/scripts`](./scripts) | Plain-code tooling: `init_db.py`, `ingest_metrics.py`, `session_cost.py`, `market_health.py` | you want to run something |
| [`/.github/workflows`](./.github/workflows) | The cron roster — all manual-dispatch until enabled | you want to turn the company on |

## Quick start

```bash
python3 scripts/init_db.py          # create data/metrics.db and data/ledger.db (idempotent)
python3 scripts/init_db.py --check  # verify both databases match the schema
sqlite3 data/metrics.db "SELECT * FROM unit_margin_daily ORDER BY date DESC LIMIT 20;"
```

Stdlib Python only, no install step. The `.db` files are gitignored: the schema and the
scripts are the artifacts, the data is rebuilt from ingest.

## For the founder

**Weekly (~30–60 min):** read the Supervisor report in `/reports` → merge or reject agent
PRs → update the OKRs in `state/BRIEF.md` → spot-check two published units against their
rows in `metrics_daily`.

**Human-only, always:** payments and payouts · account signups · publishing above a cap ·
anything in `/config` · any new external counterparty · any public communication in the
business's name.

**Open right now** (PLAN §7): sign off v3 · complete the Phase 0 signups (Apify, Stripe,
RapidAPI; optionally Travelpayouts/Viator) · confirm entity jurisdiction · review and enable
the workflows.
