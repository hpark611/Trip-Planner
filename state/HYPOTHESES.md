# HYPOTHESES — open experiments, metrics, readout dates

Each hypothesis is a bet the plan depends on, written so it can be **falsified by a query**,
not settled by argument. A hypothesis with no metric and no date is an opinion — delete it.

**Discipline**
- On the readout date the owning agent writes the result to `/reports/` and appends a
  decision to `state/DECISIONS.md`. Confirmed, refuted and *inconclusive* are all valid
  outcomes; "still working on it" is not — extend the date explicitly or close it.
- Every KPI ships with a **conservation check** ("what got worse while this got better?").
  Project Vend's CEO agent cut discounts 80% while tripling refunds; the measured metric
  improved and the leakage moved somewhere unmeasured (research/03 §1).
- Week numbering starts 2026-07-31 (week 1 = Jul 31 – Aug 6), matching PLAN §5.

---

## H1 — The auto-repair loop fixes ≥70% of induced breakages unattended

**Status:** open · **Owner:** Builder (/factory) · **Readout: end of Phase 1 — 2026-09-11**
**Why it matters:** this is the moat, not a feature. PLAN §1: "Build speed is table stakes.
The auto-repair loop is not a nice-to-have; it IS the moat." It also gates the 15-actor cap.

- **Metric:** `unattended_fix_rate = fixed_without_human_touch / induced_breakages`, over
  ≥10 induced breakages spanning ≥3 distinct failure classes (selector/schema drift,
  auth or rate-limit change, upstream endpoint removal).
- **Threshold:** ≥0.70 → gate passes, `max_total_before_auto_repair_gate` may be raised.
  <0.70 → cap the portfolio at 15 actors and reweight to Surface 2/3 (PLAN §5 kill criteria).
- **Conservation check:** did median time-to-repair or per-repair token cost blow up while
  the fix rate rose? A 100% fix rate at $40/repair is a failed hypothesis in disguise.
- **Evidence to collect:** per-breakage log (class, detection latency, patch, verification
  result, tokens, wall-clock) in `/reports/auto-repair-gate.md`.

## H2 — Apify's payout pool keeps growing ≥5%/month while its catalog grows

**Status:** open · **Owner:** market-health monitor (plain code) · **Readout: monthly, first 2026-09-01**
**Why it matters:** the beachhead's economics depend on the pool, not the catalog. The pool
grew 1.7x while the catalog grew 6.75x in nine months (PLAN §1), and the 4.5x pool growth
was subsidy-inflated — model 80–120%/yr decaying.

- **Metric:** month-over-month growth of the total payout pool vs month-over-month growth of
  published actor count, from monthly `api.apify.com/v2/store` snapshots in
  `/datasets/market-health/`. Secondary: our own rank and revenue share within the pool.
- **Tripwire (PLAN §3, `apify_pool_tripwire` in config/limits.yml):** pool <5%/mo while
  catalog >10%/mo → thesis broken; page the founder for a strategy review. Never an agent
  decision.
- **Conservation check:** pool growth concentrated entirely in house actors or the top 5
  developers counts as a *fail* even if the headline number looks healthy — track the
  distribution, not just the total.

## H3 — Actors in underserved niches reach ≥50 MAU within 60 days of publishing

**Status:** open · **Owner:** Analyst · **Readout: week 10 — 2026-10-09**
**Why it matters:** the whole niche-selection discipline rests on it. 99% of store actors
get zero users; a 98-actor case study produced 855 MAU total. If carefully chosen niches
also land at zero, our differentiator is store SEO and reliability, not niche choice — and
that changes what the Builder optimises.

- **Metric:** for each actor with ≥60 days since publish, `users` (30-day distinct) from
  `metrics_daily`; report the median and the share of actors clearing 50 MAU.
- **Threshold:** ≥50% of actors published in the first cohort clear 50 MAU by day 60.
- **Conservation check:** MAU without paid runs is vanity. Report MAU alongside
  revenue per actor and contribution margin; a high-MAU/zero-revenue cohort refutes the
  pricing model even while confirming the niche model.
- **Cohorting is non-negotiable:** report by publish-week cohort. Sitewide averages hide
  the divergence of recent cohorts (research/03 §4).

## H4 — The permit-alert wedge finds 10 paying subscribers within 8 weeks of launch

**Status:** open (not yet started — wedge launches in Phase 2) · **Owner:** Growth + Monetization
**Readout: Phase 2 — 2026-11-19** (or launch date + 8 weeks, whichever is later; record the
actual launch date here when it happens)
**Why it matters:** it is the pre-committed kill criterion for Surface 2 (PLAN §5) and the
first test of whether recurring revenue is reachable without a sales function.

- **Metric:** count of active paying Stripe subscriptions attributable to the permit wedge,
  from `metrics_daily` (`unit_type='alert_product'`) reconciled against `ledger.db`.
- **Threshold:** ≥10 paying subscribers within 8 weeks → continue and expand metros ×
  verticals. <10 → move to the second wedge (SLED + grants) on the same spine; <10 across
  both by month 6 → freeze feature work, keep the free tier as a list-builder.
- **Conservation check:** subscriber count paired with 30-day churn and refund rate. Ten
  subscribers who all cancel in month 2 refutes the hypothesis; the headline count alone
  would confirm it.
- **Pre-registered:** pricing band $29–99/mo, freemium top of funnel, no outbound contact
  (config/allowlist.yml external-contact policy) — so this tests the self-serve motion only.

---

## Closed hypotheses

_None yet. When one closes, move it here with its outcome, the query that settled it, and a
link to the DECISIONS.md entry it produced._
