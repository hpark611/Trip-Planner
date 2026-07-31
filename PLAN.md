# The Factory — Founding Plan

**Date:** 2026-07-31 · **Status:** Proposed, awaiting founder sign-off on Phase 1
**Evidence base:** three research reports in [`/research`](./research) (rails, distribution, agent-org). Read them; they carry the citations and the unverified-claims lists.

---

## 1. The thesis, refined

The original idea: automate a consumer-serving business end-to-end by riding existing GTM
rails (like Skyscanner rides airline supply + affiliate demand), with an agent organization —
one agent on monetization, one on traffic, etc. — where the **factory/process is the golden
key**, not any single site.

The research confirms the thesis but forces three refinements:

**Refinement 1 — the factory must produce *products*, not *content*.**
Every channel that rewards raw content volume is dead or dying for automation: Google's
scaled-content enforcement (50–80% traffic drops in the March 2026 core update, 71% of
affiliate sites hit), YouTube's inauthentic-content terminations, TikTok's AI monetization
ban, display CPMs −33% YoY. What survives everywhere is the same signature: **a unit that
does something an LLM answer can't be** — a game you can play, a calculator you can run, a
dataset that refreshes. The era of *pages as scale* is over; *products as scale* survives.
Our factory stamps out small interactive products iterated against real metrics.

**Refinement 2 — distribution, not production, is the constraint to design around.**
There is no verified case of a fully agent-run business making meaningful money, and every
documented failure stalled on distribution/monetization — never on content volume (fully
autonomous production pipelines cost ~$0.08/edition; production was never the bottleneck).
So we pick the beachhead by *quality of the borrowed-audience rail*, not by what's easiest
to produce.

**Refinement 3 — the org is sequential specialists on cron, not a peer committee.**
The vending-machine literature (Vending-Bench 1/2/Arena, Project Vend 1/2) says: frontier
agents capture ~13–17% of available value over a business-year; failures are long-horizon
coherence collapses *uncorrelated with context size*; multi-agent scoreboards get Goodharted
(Project Vend's CEO agent cut discounts 80% while tripling refunds). The architecture that
survives this: bounded cron sessions booting cold from durable state, write-access separated
by role, every decision-relevant number a tool call against a real store, human gates on
money/accounts/publish volume.

**The one-line company:** *a git repo that is a business — agents on cron produce and
optimize small monetizable web products against a shared metrics database, riding self-serve
supply rails and portal/search demand rails, with the founder as a weekly board meeting.*

---

## 2. The strategy: two engines, one factory

Both top-ranked opportunities from the research, run as a portfolio because their risks are
nearly uncorrelated (portal-algorithm traffic vs. search traffic; ad rev-share vs. affiliate):

### Engine A — Game Factory → CrazyGames (the beachhead; cash flow now)

Both research agents independently ranked this #1. Why:

- **Only major channel where distribution does not depend on Google.** CrazyGames (50M+
  monthly players) and Poki (1B plays/month) are commercially *required* to route their
  audience to new games. No SEO sandbox, no cold start.
- **Fully self-serve** (CrazyGames): upload HTML5 build + SDK, QA feedback in 1–2 days, no
  exclusivity — the same build ships to every portal simultaneously. No BD, ever.
- **Feedback loops in days, not months** — 10–50x faster than SEO. This is what makes it the
  right *first* engine: the factory learns at the cadence of the channel.
- **Portfolio economics fit agents exactly**: a decent casual game earns $200–$2,000/month;
  the play is many cheap shots on goal, letting the portal's recommender find winners and
  killing losers. Volume of *iterated, distinct* products — precisely what an agent factory
  does and a human studio can't afford.
- **Time to first dollar: ~4–10 weeks.**

Design constraints from the research:
- Build for the **daily-return mechanic** (Wordle/Connections-class formats are the durable
  slice of 2026 casual play), not one-shot novelty.
- **Instrument AI-provenance logging from day one**: Poki requires, on request, an overview
  of creation process, prompts, and iterations. Our factory logs this natively — it's a
  moat, since we can satisfy an audit no human-prompted "AI slop" shop can.
- Distinct personality/polish per title — portals reject template swaps. The factory's
  quality gate must be a real playtest loop, not a lint pass.
- Every game carries a link back to our own portal domain — Poki pays **100% rev-share on
  traffic you bring yourself**, so an owned portal compounds later.

### Engine B — Travel Data Tools (the compounding asset; starts light, scales after A pays)

The repo is named Trip-Planner for a reason — and travel turns out to be the right search
vertical *because the rails just consolidated*: Amadeus killed self-service APIs (July 17,
2026), Kiwi went invite-only, Skyscanner has traffic minimums, Booking.com purged small
affiliates. **Travelpayouts (instant API token, no traffic minimum, 100+ brands incl.
hotels at 4–7%) and Viator (activities, ~8%, API on signup) are the last zero-gate rails
standing.** Scarcity of self-serve supply = fewer new competitors behind us.

Shape (dictated by the distribution research — dataset → tool → pages, never articles):
- **Dataset first**: continuously accumulate Travelpayouts' 48-hour cached flight-price
  data (real demand-side search data most competitors never touch) into our own historical
  price database. This is the proprietary data moat; it only grows with time, which is why
  Engine B starts *now* even though its pages come later.
- **Tools, not articles**: price-history charts, "where can I fly under $X in month Y"
  solvers, trip-cost calculators, fare-drop alerts with email capture. Tools have 3–5% AI
  Overview trigger rates vs ~90%+ for comparison articles, earn backlinks, and are
  structurally uncompressible by LLM answers.
- **Monetization weight**: hotels (4–7%) + Viator activities (8%) + eSIM/insurance
  (Saily 15%, SafetyWing 10% + repeat-purchase) carry the P&L; flights (1.1–1.6%) are the
  traffic hook, not the revenue.
- **Explicitly banned output**: "best X for Y" articles — triple kill shot (95% AIO trigger,
  named Google enforcement target, named in Amazon's 2026 AI policy).
- Expect **6–12 months to meaningful search revenue**; Engine A funds the wait. GEO overlay
  (statistics/citations/quotations, Bing indexing, schema) and email capture from day one.

### Explicitly avoided (evidence in report 2)
Reddit posting, TikTok, YouTube Shorts automation, article-shaped affiliate content, Amazon
Associates as a primary rail, any single OTA as a load-bearing revenue line.

---

## 3. The org: repo-as-company

```
/factory/          # Engine A: game templates, engine wrappers, build pipeline, playtest harness
/games/<slug>/     # one directory per shipped game (build + provenance log + metrics ref)
/site/             # Engine B: the travel tools site (static + client-side JS tools)
/datasets/         # accumulated price history, eSIM pricing tables, etc.
/data/metrics.db   # SQLite fact table: one row per unit (game or URL) per day
/data/ledger.db    # every $ in/out, idempotency keys, approval refs
/config/           # HUMAN-ONLY (hook-enforced): allowlist.yml, budgets.yml, limits.yml
/state/            # BRIEF.md (OKRs), DECISIONS.md (append-only), HYPOTHESES.md (experiments)
/reports/          # analyst dailies, supervisor weeklies
/research/         # evidence base (this round + future rounds)
```

### Agents and cadence — start with ONE, split on evidence

Per Anthropic's guidance (and the write-conflict rule), we do **not** start with a peer
committee. Phase 1 runs a single Builder agent plus deterministic ingest. Specialist roles
activate only when their trigger fires:

| Agent | Cadence | Mandate | Activates when |
|---|---|---|---|
| Metrics ingest (plain code, no LLM) | daily | pull portal stats, GSC, GA, affiliate APIs → metrics.db | day 1 |
| **Builder** | daily session | build/iterate games (later: tools), open PRs, log provenance | day 1 |
| Analyst (**read-only**) | daily | grade the portfolio from metrics.db; never touches production | first game live |
| Growth | weekly | portal submission optimization, cross-portal distribution, site SEO/GEO | 3+ games live |
| Monetization | weekly | placement/pricing experiments, program proposals (joins are human-only) | first revenue |
| Supervisor | weekly | Goodhart hunt ("what got worse while this improved?"), weekly report | 2+ agents active |

Rules that are not up for debate (each traces to a documented failure):
1. **Cron sessions booting cold from repo state; no always-on loops** (meltdown-loop defense).
2. **Every decision-relevant number is a tool call against metrics.db/ledger.db** — the
   toolset must make guessing impossible (Project Vend's below-cost pricing).
3. **The agent that grades work never produced it** (hallucinated-progress defense).
4. **Every KPI ships with a conservation check** (Seymour's refunds-for-discounts swap):
   e.g., Builder's metric is *contribution margin per unit* (revenue − token/production
   cost), never units shipped.
5. **Agents propose via PR; humans merge money-adjacent and volume-threshold changes.**
6. **Human-only, always**: payments/payouts, account signups (ToS acceptance is a legal
   act), /config/ edits, new external counterparties, public communications.
7. **No agent ever clicks our own affiliate links** (indistinguishable from click fraud);
   link checks are HEAD-only against our own URLs.
8. **Circuit breakers are plain code, not agent judgment**: publish caps, spend caps
   (per-session + daily, terminate not alert), cohort-indexation halt for Engine B.

### The founder's job (~60 min/week + approvals)
Weekly board meeting: read supervisor report → merge/reject PRs → set next week's OKRs in
`BRIEF.md` → spot-check 2 games and 3 pages. Plus one-time account signups (below).

---

## 4. Roadmap

### Phase 0 — Incorporate the repo (week 1)
- Scaffold the directory structure, `CLAUDE.md` operating procedures, config files,
  metrics/ledger schemas, provenance-logging harness, GitHub Actions cron skeleton.
- **Founder tasks (human-only)**: register CrazyGames developer account; register
  Travelpayouts, Viator, SafetyWing accounts; buy the portal domain. ~2 hours total.
- **Verification sprint** (unverified high-stakes claims, from an unrestricted network):
  CrazyGames standard rev-share (the #1 number), Poki AI-provenance policy text, Amazon
  Associates AI clauses (before ever touching it), Travelpayouts Live Search threshold.

### Phase 1 — First shots on goal (weeks 2–6)
- Builder produces **3–5 distinct daily-return-mechanic games**, each through the playtest
  harness, each with provenance logs, each submitted to CrazyGames + itch.io simultaneously.
- Metrics ingest live from first submission (portal stats → metrics.db).
- Success gate: ≥1 game through Full Launch; first portal revenue accruing.
- Engine B in background: price-history accumulation job starts writing `/datasets/` daily
  (zero pages published — the dataset compounds silently).

### Phase 2 — Iterate what the data says (weeks 6–12)
- Analyst activates; kill/iterate/replicate decisions from real retention + RPM data.
- Scale to ~2 new games/week *only if* margin per game is positive including token costs.
- First €100 CrazyGames payout expected in this window.
- Poki submission attempt with our provenance logs once we have a >3-min-retention title.

### Phase 3 — Second engine ignition (months 3–6)
- With Engine A cash-flowing and 60–90 days of proprietary price history accumulated:
  launch the travel tools site — 3 tools, ≤20 pages, index-gated, email capture, GEO overlay.
- Growth + Monetization agents activate. eSIM/insurance comparison tables added only with
  live-maintained pricing data.
- Own game-portal domain launches (the Poki 100%-rev-share bridge + owned ad inventory).

### Phase 4 — The factory as the product (month 6+, only if Phases 1–3 hit gates)
- Replicate the playbook into an adjacent vertical, or license/spin the factory itself.
- Decision made then, with data — not now.

### Kill criteria (pre-committed, so we don't rationalize later)
- **Engine A**: if after 8 shipped games no title clears $100/month or CrazyGames rejects
  >80% of submissions → the quality-gate thesis is wrong; halt and rethink before game 9.
- **Engine B**: if cohort indexation <50% after two cohorts, or zero affiliate revenue by
  month 6 of pages being live → freeze publishing, keep the dataset, reassess.
- **Org**: if any month's total token spend exceeds that month's revenue after month 4 of
  Phase 2 → shrink to the single best-performing unit until margin-positive.

---

## 5. Targets (honest, evidence-anchored)

| Milestone | Target | Basis |
|---|---|---|
| First revenue accruing | week 4–8 | CrazyGames QA 1–2 days; 4–10 weeks to first dollar (research §1) |
| First payout ≥ €100 | month 2–3 | CrazyGames threshold + NET 60 |
| $500–1,500/month | month 4–6 | 4–8 live games × $100–300 median (below the optimistic $500–3k single-source figure) |
| $3–8k/month | month 9–12 | game portfolio + first travel-tool affiliate revenue + owned portal ads |

Prior to hold in mind: frontier agents captured 13–17% of available value in the cleanest
benchmark we have. Targets assume the *system* (bounded sessions + real metrics + human
board) outperforms a raw agent, which is the entire bet of the architecture.

---

## 6. Immediate next actions

1. Founder: approve this plan (or redline it) — especially the two-engine choice and kill criteria.
2. Founder: the ~2 hours of account signups in Phase 0 (agents cannot legally do these).
3. Agents: scaffold Phase 0 repo structure + verification sprint on the flagged claims.
4. Agents: first game design brief + playtest harness spec for founder review.
