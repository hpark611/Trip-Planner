# The Factory — Founding Plan (v3)

**Date:** 2026-07-31 · **Status:** Proposed, awaiting founder sign-off
**v3 change:** founder asked for TAM evidence before committing to aggressive competition.
Two ceiling-evidence TAM studies (report 06) confirmed the $10k/mo path, killed job boards
as an aggressive bet, redirected the alert product to under-attacked wedges, and added a
dated off-platform mandate. **Evidence base:** six research reports in [`/research`](./research).

---

## 1. The thesis, refined (v1 + v2 refinements stand)

Automate a consumer/prosumer cash-flow business end-to-end on existing GTM rails, operated
by an agent organization where the factory/process is the golden key.

1. **Products, not content** (v1). 2. **Distribution, not production, is the constraint**
(v1). 3. **Sequential specialists on cron, hard human gates** (v1). 4. **The core
competence is maintained data plumbing** (v2).

**v3 refinement — where superiority converts to share.** The TAM work showed production is
*already commoditized everywhere we looked* (Apify's catalog grew 6.75x in 9 months while
its payout pool grew 1.7x; 15+ automated clones in govcon alerts). A "superior factory"
wins only on axes competitors can't cheaply copy:
- **Maintenance-under-breakage at near-zero marginal cost** — keeping hundreds of
  collectors alive through upstream changes;
- **Fragmentation coverage** — indexing 90,000+ SLED jurisdictions / long-tail niches no
  human team can afford;
- **Distribution mechanics** — store SEO, schema, MCP/x402 agent surfaces, measured and
  iterated.
Build speed is table stakes. The auto-repair loop is not a nice-to-have; it IS the moat.

---

## 2. The TAM verdict (report 06, ceiling-evidence method)

| Market | Immediate SAM | Verified ceilings | $10k/mo @12mo | $50–100k/mo @3yr |
|---|---|---|---|---|
| **Apify/data tools** | **$12M/yr payout pool** (D, growing ~2x/yr; broader self-serve DaaS SAM $300–400M) | Top independents >$10k MRR (D); SerpApi $3–10M ARR bootstrapped; solo off-platform API $10k MRR in 12mo (D) | **Yes (~70–75%)** = top 10–30 dev rank | **Not on-platform**; yes via DaaS ladder ($50–125k/mo modeled portfolio) |
| **Job boards** | $150–400M US self-serve slice, **shrinking** | P90 board = **$2.25k/mo**; no-sales ceiling **$3–5k/mo/board** (industry consensus); P99 (RemoteOK) $41k built on an irreproducible personal audience | Plausible-but-hard | **No** — needs a sales function; channel collapsing (Indeed feed lockout, AI-search −23–85% publisher traffic, postings −36%) |
| **Gov/reg alerts** | Govcon intelligence $400–700M; low-end segment exists but unvalidated | GovWin ~$29k avg/customer, ~5,800 customers; low-end entrants $19–199/mo, none with disclosed revenue | **Yes — most reachable**: 127–204 subs = 0.15–0.24% of ~85k active small contractors, prospect list publicly downloadable | $50k = ~630 subs (plausible); $100k needs upmarket or adjacency |

**Key warnings absorbed into the plan:** federal-opportunity alerts specifically is
commoditized (15+ clones) and DOGE-exposed (small-business contractors hit hardest);
Apify is thinly capitalized and its 4.5x pool growth was subsidy-inflated (model
80–120%/yr decaying); consumer recall alerts have zero traction evidence against a free
government substitute.

**Where the ceilings are still open:** own-brand data API/DaaS (SerpApi path);
**permit/license monitoring** (proven $19–300/mo pricing, ~3 automated entrants, clear B2B
ROI, ~$100–250M segment); **SLED + grants monitoring** (90,000+ fragmented jurisdictions —
agent-native coverage — under a $20–42k/yr GovWin price umbrella).

---

## 3. Strategy v3: one competence, a ladder of three surfaces

### Surface 1 — Apify Actor portfolio (beachhead, weeks 1–6)
Unchanged from v2, with TAM-informed discipline:
- **Niche selection + store SEO + reliability over volume.** 40 actors in underserved
  niches beat 500 in saturated ones (evidence: 98-actor case → 855 MAU; 99% of actors get
  zero users; top-20 differentiate on seo metadata).
- **Proof-point #1: the auto-repair loop** (agent detects broken actor from failed-run
  signatures, patches, redeploys, verifies) before scaling past ~15 actors.
- **Diligence #0:** pull `api.apify.com/v2/store` for the real earnings distribution;
  track payout-pool vs catalog growth monthly — **tripwire: pool <5%/mo while catalog
  >10%/mo = thesis broken, reweight.**
- Cross-list to RapidAPI; MCP + x402 exposure on everything.
- ATS/job-feed actors stay in scope — sold as data tools to the ~50,000 existing job
  boards and recruiters (picks and shovels), NOT to run our own boards.

### Surface 2 — Permits/SLED/grants monitoring (the aggressive recurring bet, weeks 6–16)
Replaces v2's job board + generic gov alerts:
- One alerting spine. **Wedge order: (1) permit/license monitoring** (B2B buyers with
  proven willingness-to-pay at $19–300/mo; only ~3 automated entrants), **(2) SLED +
  grants opportunity alerts** (fragmentation moat: agents index 90,000 jurisdictions,
  humans can't; GovWin's $20–42k/yr SLED pricing leaves a huge umbrella), **(3) federal
  opportunities as a feature** (one more feed — never the headline product; that niche is
  commoditized).
- Freemium → $29–99/mo Stripe self-serve. Target: 130–200 subscribers by month 12
  (≈$10k/mo standalone), ~630 by year 3 (≈$50k/mo).
- Distribution: AIO-proof saved-search products; the SAM.gov/permit-applicant prospect
  lists are public; content only as tool-shaped pages per report 2 rules.

### Surface 3 — Own-brand data API / DaaS (the ceiling-breaker, months 6–18)
The SerpApi/Scrape Creators path: graduate the best-performing actor categories into an
own-brand usage-priced API + custom datasets on data marketplaces.
- **Mandate: ≥50% of revenue off-platform by month 18** (Apify counterparty risk:
  ~$3.5M raised ever vs ~$12M/yr paid out; take-rate/ranking/house-actor risk).
- Marketplace listings double as lead-gen for higher-ACV custom feeds (documented
  precedent: inbound enterprise work one day after listing).

### Bench (kept warm, not built)
Travel dataset accumulator (running, ~free); web games (uncorrelated consumer hedge);
eSIM/VPN; crypto alerts (pending jurisdiction check); FCC broadband (pending ISP payout
verification); job boards (only as customers of our data tools).

---

## 4. The org: repo-as-company (v2 structure stands)

Same directory layout, agent roster, cadences, eight non-negotiable rules, and circuit
breakers as v2 (`/boards/` becomes `/alerts/` wedge modules). One addition:

- **Market-health monitor (plain code, monthly):** Apify payout pool vs catalog count;
  permit/SLED entrant count; subscriber churn cohorts. Feeds the tripwires in §3 so
  strategy reviews run on data, not vibes.

---

## 5. Roadmap v3

**Phase 0 (week 1)** — scaffold repo; founder signups (~2h): **Apify, Stripe, RapidAPI**
(+ Travelpayouts/Viator for the bench option). Verification sprint: Apify store API pull;
ATS ToS ×6; permit-data source inventory (city/county portals, Accela/OpenGov APIs);
SLED procurement portal inventory; HigherGov/Fed-Spend feature-gap teardown.

**Phase 1 (weeks 2–6)** — 10–15 actors in underserved niches; auto-repair loop proven on
induced breakages (gate: ≥70% unattended fix rate); first paid runs.

**Phase 2 (weeks 6–16)** — alerting spine + permit wedge live in 2–3 high-value metros ×
verticals; first Stripe subscribers; SLED feed #1. Analyst agent activates.

**Phase 3 (months 4–9)** — scale what metrics say; begin Surface 3 (own-brand API for the
top actor category); expand SLED coverage as the moat compounds.

**Phase 4 (months 9–18)** — DaaS/custom datasets; ≥50% revenue off-platform; revisit bench.

### Kill criteria (updated)
- **Apify:** store-API earnings distribution shows median active-actor revenue below
  token+compute cost, or pool-growth tripwire fires, or auto-repair gate fails → cap at 15
  actors, reweight to Surface 2/3.
- **Permits/SLED:** <10 paying subscribers within 8 weeks of a wedge launching → try the
  second wedge off the same spine; <10 across both by month 6 → freeze, keep free tier as
  list-builder.
- **Org:** any month's token+compute spend > that month's revenue after month 4 → shrink
  to best surface until margin-positive.

---

## 6. Targets (TAM-validated)

| Milestone | Target | Basis |
|---|---|---|
| First revenue | week 2–4 | Apify pay-per-result |
| $10k/mo | month 10–14 | two independent validated paths (top-30 Apify rank ~70–75%; or ~150 subscribers) |
| $50k/mo | month 24–36 | portfolio: store $15–30k + cross-list $5–15k + own API $20–50k + alerts ~630 subs |
| $100–125k/mo | month 30–42 | requires Surface 3 succeeding + one wedge upmarket |

---

## 7. Open decisions for the founder

1. Sign off v3 (Apify beachhead + permits/SLED wedge + DaaS ladder).
2. Phase 0 signups (Apify, Stripe, RapidAPI; optional Travelpayouts/Viator).
3. Jurisdiction facts (entity country) — gates crypto bench option and informs Stripe setup.
