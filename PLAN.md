# The Factory — Founding Plan (v2)

**Date:** 2026-07-31 · **Status:** Proposed, awaiting founder sign-off
**v2 change:** after the founder challenged v1 for anchoring on their own two examples
(travel, games), two divergent research passes evaluated ~30 additional business models
matching the abstract thesis. The merged ranking changed the recommended beachhead.
**Evidence base:** five research reports in [`/research`](./research).

---

## 1. The thesis, refined (unchanged from v1, plus one addition)

Automate a consumer-serving, cash-flow business end-to-end by riding existing GTM rails —
self-serve supply (APIs, affiliate networks, marketplaces) and algorithmic demand (search,
store ranking, portals) — operated by an agent organization where the **factory/process is
the golden key**, not any single site.

The three v1 refinements stand:
1. **Products, not content** — every channel rewarding raw content volume is dead for
   automation; what survives is a unit an LLM answer can't *be* (a tool, a dataset, an alert).
2. **Distribution, not production, is the constraint** — no verified fully-agent-run
   business exists; every failure stalled on distribution/monetization, never production.
3. **Sequential specialists on cron, not a peer committee** — bounded sessions from durable
   state, numbers from tool calls not memory, conservation checks on every KPI, human gates
   on money/accounts/volume.

**v2 addition — the unifying insight from the divergent passes:**
Across every surviving model, the factory's core competence turns out to be the same thing:
**building and continuously maintaining data plumbing — collectors, normalizers, change
detectors, alerting spines.** Schema-unstable feeds, long-tail enumeration, freshness
maintenance: work that defeats human operators economically and that agents do natively.
One artifact class monetizes on multiple surfaces: sold directly to developers/agents
(Apify), powering consumer surfaces (job boards, alert products, travel tools), and
compounding into proprietary datasets. **The maintenance IS the moat.**

---

## 2. The merged ranking (all five reports, ~30 models evaluated)

Scored on: self-serve supply · self-serve demand rail · agent structural edge · payout
economics · time to first dollar · platform/policy risk.

| # | Model | First $ | Revenue shape | Why it ranks here |
|---|---|---|---|---|
| 1 | **Apify Actor factory** (scrapers/data-tools marketplace) | days–weeks | usage-based, recurring, 80% share | Most LLM-tractable artifact of anything surveyed; self-serve publish, no AI policy; store ranks on Google long-tail AND serves AI-agent demand via MCP; documented catalog/cross-discovery effect; per-SKU telemetry in days. Kill risk: maintenance treadmill → the auto-repair loop is the make-or-break prototype. |
| 2 | **Programmatic niche job boards** (ATS public endpoints + CPC backfill + email alerts) | 4–8 wks | CPC from click one + email asset | Best self-serve supply story found: Greenhouse/Lever/Ashby/Workable/Recruitee/Personio endpoints need no key, no account. Long-tail enumeration + normalization is the clearest agent edge in the program. Proven solo benchmark $2.3k/mo @ 99% margin; no single counterparty can terminate. |
| 3 | **Gov-data alert subscriptions** (SAM.gov contracts, FDA/NHTSA recalls, H-1B salary data) | 2–6 wks | $19–49/mo recurring | Zero gatekeepers (statutory publication); zero platform-termination risk; AIO-proof (saved searches behind login); needs 10 paying users, not 25k pageviews. Narrower TAM, US-only. |
| 4 | **Web games → CrazyGames** (v1's beachhead) | 4–10 wks | portal ad rev-share | Still excellent: only consumer channel where the platform must bring the audience; days-to-feedback. Demoted because the quality bar ("distinct personality, polish") is a harder automation problem than data-plumbing correctness, revenue is portal-mediated, and it shares no factory competence with 1–3. Kept as the uncorrelated hedge. |
| 5 | **Travel data tools** (Travelpayouts/Viator, v1's Engine B) | months (6–12 to meaningful) | affiliate 4–8% | Rails scarcity still real (last zero-gate travel APIs). Dataset accumulation is nearly free to run now; pages come later. Kept as a dataset option, not an engine. |
| 6 | eSIM/VPN comparison; crypto alerts (20–70% lifetime, pending jurisdiction check); FCC broadband lookup (pending ISP payout verification); Shopify/Forge (1–2 concentrated bets, not factory plays); VS Code / Obsidian probes | — | — | Bench. Each has one gating unknown or wrong clock. |

**Rejected with dispositive evidence** (see reports 4–5): mobile app stores (Apple's June
2026 rule authorizes removing AI-generated low-engagement apps), Amazon price tracking
(cold-start impossible since May 2026), Etsy, AI music, Adobe Stock, Steam cheap games
(median $249), Chrome Web Store (median 9 users), Gumroad, GPT Store (invite-only),
lead-gen (TCPA class-action tail risk), pharmacy (GoodRx ToS forbids comparison), bank
rates (YMYL), real estate (MLS licensing moat), sportsbooks (38-state licensing), event
tickets (Ticketmaster pays $0.30/sale), UK energy (Ofgem accreditation),
browser-extension price trackers (Honey fallout), streaming availability (structurally
capped), article-shaped affiliate anything.

---

## 3. Recommended strategy: one competence, three surfaces

**The factory builds data plumbing. It monetizes the same competence on three surfaces,
sequenced by time-to-cash:**

### Surface 1 — Apify Actor portfolio (beachhead, weeks 1–6)
Ship useful, well-documented Actors (scrapers, feed normalizers, monitors) to Apify Store.
Pay-per-result pricing. Every Actor is MCP-exposed (pre-positioned for agent-commerce
rails at zero marginal cost) and cross-listed to RapidAPI as a platform hedge.
- **Proof-point #1 (before scaling past ~15 Actors): the auto-repair loop** — agent
  detects a broken Actor from failed-run signatures, diagnoses, patches, redeploys, and
  verifies. If this works, the maintenance treadmill becomes our moat instead of our
  ceiling. If it doesn't, we cap the portfolio small and reweight to Surfaces 2–3.
- **Diligence task #0:** scrape Apify Store ourselves (public store-analyzer Actors exist)
  to build the real earnings distribution before over-committing. The 98-Actors case study
  is Apify's own marketing and withheld revenue.

### Surface 2 — One niche job board (first consumer surface, weeks 4–10)
The ATS-crawling Actors from Surface 1 *are* the supply side of a job board — the same
artifact earns twice. Pick one niche (criteria: high ATS coverage, employer demand proven
by backfill CPC rates, low incumbent quality), publish with JobPosting JSON-LD for Google
for Jobs, monetize backfill CPC from click one, build the email-alert list as the durable
asset. Ship search + alerts only — no AI candidate scoring (EU AI Act high-risk category).

### Surface 3 — Gov-data alert product (recurring revenue, weeks 8–16)
One alerting spine, two feeds to start (federal contract matches by NAICS/keyword;
FDA/NHTSA recall alerts by product category). Free tier + $19–29/mo saved-search tier via
Stripe. Same collectors-and-change-detection competence; revenue recurring by construction;
zero platform risk.

### Options held, not built now
- **Travel dataset accumulator** (from v1): keep the cheap daily job accumulating
  Travelpayouts price-history into `/datasets/` — it compounds silently and keeps the
  travel-tools option alive at ~zero cost. Founder already asked for Travelpayouts/Viator
  signups; still worth doing.
- **Games**: the uncorrelated hedge. Revisit at Phase 3 if founder wants a consumer-fun
  bet; the v1 games plan is preserved in git history and report 1/2.
- **Crypto alerts**: pending a jurisdiction/eligibility check (single gating question).
- **FCC broadband lookup**: pending verification of a self-serve ISP affiliate rail.

---

## 4. The org: repo-as-company (unchanged from v1, targets updated)

```
/factory/          # actor templates, build+test+deploy pipeline, AUTO-REPAIR loop
/actors/<slug>/    # one dir per published Actor (source + provenance + metrics ref)
/boards/<niche>/   # job-board site(s): crawler config, normalizer, JSON-LD templates
/alerts/           # alerting spine + feed adapters (SAM.gov, openFDA, NHTSA)
/datasets/         # accumulated price history and other compounding data
/data/metrics.db   # SQLite: one row per unit (actor/page/alert-product) per day
/data/ledger.db    # every $ in/out, idempotency keys, approval refs
/config/           # HUMAN-ONLY (hook-enforced): allowlist.yml, budgets.yml, limits.yml
/state/            # BRIEF.md (OKRs), DECISIONS.md (append-only), HYPOTHESES.md
/reports/          # analyst dailies, supervisor weeklies
/research/         # evidence base
```

Agent roster, cadence, and the eight non-negotiable rules from v1 apply unchanged
(cron sessions cold-booting from repo state; every number a tool call; read-only Analyst;
conservation checks on every KPI — Builder's metric is **contribution margin per unit**
including token + compute costs, never units shipped; PRs not pushes; human-only money/
signups/config; no traversing our own affiliate links; circuit breakers in plain code).

New unit-specific circuit breakers:
- **Actor health:** failed-run rate above threshold for >48h with auto-repair unable to fix
  → auto-unpublish and page the founder (protects store reputation and quality score).
- **Compute margin:** any Actor whose Apify compute cost exceeds revenue for 14 days →
  auto-flag for repricing or retirement (mispriced Actors net $0).
- **Job board:** stale-posting rate (dead apply links) above threshold → crawl frequency
  escalation, then delisting; staleness is what kills job boards' Google standing.

---

## 5. Roadmap

### Phase 0 — Incorporate (week 1)
- Scaffold repo structure, CLAUDE.md procedures, configs, metrics/ledger schemas,
  GitHub Actions cron skeleton.
- **Founder tasks (human-only, ~2h):** Apify account + payout details; Travelpayouts,
  Viator signups (dataset option); Stripe account (for Surface 3); RapidAPI account.
- **Verification sprint** (from an unrestricted network): Apify store earnings
  distribution (scrape it); ATS endpoint ToS ×6; Adzuna partner-program terms; Jooble
  affiliate signup; crypto-affiliate jurisdiction check; CrazyGames rev-share (keeps the
  hedge priced).

### Phase 1 — Beachhead + proof point (weeks 2–6)
- Ship first 10–15 Actors across 3 categories (ATS/job feeds; gov feeds; general-demand
  scrapers chosen from store-gap analysis). Pay-per-result pricing, MCP-exposed,
  cross-listed to RapidAPI.
- **Build and prove the auto-repair loop on deliberately broken Actors.**
- Success gate: first paid runs; auto-repair fixes ≥70% of induced breakages unattended.

### Phase 2 — Consumer surfaces (weeks 4–12, overlapping)
- Niche selection for the job board (data-driven, from Surface 1 crawl coverage);
  launch board #1 with backfill CPC + JobPosting schema + weekly alert emails.
- Alerting spine + first gov feed; first Stripe subscribers.
- Analyst agent activates; kill/iterate/replicate from metrics.db.

### Phase 3 — Compound or diversify (months 3–6)
- Scale what the data says: more Actors vs. board #2 vs. second alert feed.
- Decide the hedge: games experiment, travel tools launch (on 90+ days of accumulated
  price data), or neither.
- Own-domain "actor directory" pages for SEO long-tail (tool-shaped, per report 2's
  surviving-format rules).

### Kill criteria (pre-committed)
- **Apify:** if by end of month 2 the scraped store-earnings distribution shows median
  active-Actor revenue below token+compute cost, or auto-repair proof fails → cap at 15
  Actors, reweight to Surfaces 2–3.
- **Job board:** if board #1 shows <$200/mo run-rate by week 12 or Google for Jobs
  indexation fails → try one different niche with existing crawlers, then stop at two.
- **Alerts:** if <10 paying subscribers within 8 weeks of launch → keep free tier as
  list-builder, stop feature investment.
- **Org:** if any month's total token+compute spend exceeds that month's revenue after
  month 4 → shrink to the single best-performing surface until margin-positive.

---

## 6. Targets (honest)

| Milestone | Target | Basis |
|---|---|---|
| First revenue accruing | week 2–4 | Apify pay-per-result; no deal cycle |
| First payout | month 2 | $20 PayPal / $100 bank thresholds |
| $500–1,500/mo | month 3–5 | Actor portfolio + job-board CPC + first subs |
| $3–8k/mo | month 9–12 | compounding catalog + 1–2 consumer surfaces |

Held prior: frontier agents captured 13–17% of available value in the cleanest benchmark.
The bet remains that the *system* (bounded sessions + real metrics + human board) beats a
raw agent. Numbers above are set below the marketing-sourced figures in the research.

---

## 7. Decision points for the founder

1. **Approve the v2 engine change** (Apify beachhead + job board + gov alerts; games and
   travel demoted to options) — or keep v1's games beachhead. Both are defensible; v2 has
   faster cash, one shared competence, and lower policy risk; v1 has the stronger pure
   consumer story.
2. Account signups (Phase 0 list).
3. Jurisdiction facts needed for the bench options: your tax residence / entity country
   determines crypto-affiliate eligibility and lead-gen exposure (we rejected lead-gen
   regardless).
