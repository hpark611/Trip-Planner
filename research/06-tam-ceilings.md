# Research Report 6 — TAM, Ceilings, and Where Aggression Is Justified

> Two Opus research agents, 2026-07-31. Method: TAM/SAM/SOM plus **ceiling evidence** (what
> operators verifiably earn), since headline TAM is noise for a cash-flow business. WebFetch
> was proxy-blocked throughout; figures are search-synthesis with confidence tags —
> (D) disclosed, (T) third-party estimate, (M) derived model, (U) junk. Junk market reports
> (e.g. "$423B web scraping by 2035") were identified and discarded.

## The test applied

1. **Ceiling evidence** — best small operators' verified earnings, not analyst TAM.
2. **Share-required-for-target** — $10k/mo by month 12; $50–100k/mo by year 3.
3. **Does factory superiority convert to share?** — only where the market rewards the axis
   we're superior on.

---

## Market 1 — Data tools / Apify surface

### Size
- Web scraping **software** market: ~$1.0–1.2B (2026), 13–18% CAGR (T, Mordor et al.).
- Reality check via booked revenue: **Bright Data $300M ARR, +50% YoY** (D) — one
  enterprise player is ~a quarter of the whole pool. ~70–80% of dollar-weighted demand is
  enterprise-BD-shaped and inaccessible to us.
- **The immediate SAM is precisely known because Apify publishes it: community developer
  payouts hit $1M/month in May 2026** (D, up from $222k/mo a year earlier) —
  **a ~$12M/yr pond** split among all developers. Grossed up: community-actor GMV
  ≈ $15–24M/yr (M).
- Self-serve web-data tooling (own-brand API/DaaS ladder): **SAM ≈ $300–400M/yr** (M).
- Alt-data buy-side spend: $2.8B actual, +17% YoY (T, Neudata — credible).

### Ceiling evidence
| Who | $/month | Conf |
|---|---|---|
| Entire Apify community pool | $1.0M (May 2026) | D |
| Apify's "most successful independent creators" | >$10k MRR | D |
| "Many" devs | >$3k; "many others" >$1k | D |
| Modeled top-10 store dev | $10–40k | M |
| 98-actors-in-6-months case | 855 MAU — plausibly low-single-digit $k | D (usage), M ($) |
| **Scrape Creators** (solo, off-platform API) | **$10k MRR at exactly month 12 → ~$20k** | D self-reported |
| **SerpApi** (bootstrapped, ~30 people) | $3M–10M+ ARR; 40% of revenue from AI companies | T conflicting |
| Zigpoll (solo, adjacent SaaS) | $125k MRR | D |

### The finding that stress-tests the 80/20 thesis
**Store supply grew 8,000 → ~54,000 actors in ~9 months (6.75x) while the payout pool grew
~1.7x. Revenue per listed actor collapsed ~$81 → ~$20/month.** AI codegen has already
commoditized actor *construction* — everyone got a factory this year. Independent analysis:
99% of actors get ~zero users; top-20 differentiation is store-SEO metadata; top-20 pricing
clusters at $0.002–0.005/result (race to the bottom). **The scarce assets are (1) niche
selection + distribution and (2) maintenance-under-breakage — not build speed.**

### Growth
Underlying agentic demand: MCP SDK ~97M downloads/mo; agentic traffic +7,851% YoY; 57.4% of
HTTP requests are bots; Apify×x402 makes 20k actors agent-payable in USDC. But ~52% of AI
crawler demand is *training* (bulk deals to Bright Data-class vendors, not marketplaces).
**Model the addressable pool at 80–120%/yr for 2 years, decaying — not the headline 4.5x
(inflated by the $1M Challenge subsidy and a low base).**

### Verdict
- **$10k/mo by month 12: YES (~70–75%)** — requires ~top 10–30 developer rank (~1% of
  pool today, ~0.3–0.5% of the mid-2027 pool). Precedent: Scrape Creators did exactly this
  solo in exactly 12 months.
- **$50–100k/mo by year 3: NOT on Apify alone** (would need 5–10% of the entire pool).
  Achievable as a portfolio: store $15–30k + cross-listings $5–15k + **own-brand
  API/DaaS $20–50k** (the SerpApi path — the single highest-leverage move) + custom
  datasets $10–30k = **$50–125k/mo**.
- **Mandate: ≥50% of revenue off-platform by month 18.** Apify is thinly capitalized
  (~$3.5M raised ever vs ~$12M/yr paid out) — take-rate/ranking/first-party-competition
  risk is real. Treat the store as proving ground + lead-gen (precedent: an actor dev got
  inbound enterprise custom-data work one day after listing an agency page).
- **Tripwire before committing capital:** track Apify's published monthly payout vs the
  store's actor count for 3 months. Payout growth <5%/mo while catalog grows >10%/mo =
  thesis broken. Also pull `api.apify.com/v2/store` (one unauthenticated call) for the
  monetized-vs-free split.

---

## Market 2 — Niche job boards: DEMOTED by the evidence

### Ceiling evidence (the decisive table)
| Operator | $/month | Conf |
|---|---|---|
| We Work Remotely (P99.9) | ~$358k | T, cross-checks vs posts×price |
| RemoteOK (P99) — founder-disclosed, Stripe-verified | **$41k** (and built on a massive personal audience) | D |
| Flippa-listed 4-yr board, 1.4M pageviews/yr (P90) | **$2.25k rev / $1.5k net** | D (marketplace-verified) |
| MoAIJobs (solo, AI niche) | $2.3k → $3k | D |
| P50 of ~50,000 boards | ~$0–50 | M |

**Industry consensus: the no-sales ceiling is $3–5k/mo per board** — every revenue stream
past that (employer subscriptions, branding, ATS integrations) requires human selling.
MoAIJobs' founder's own stated path to $30k/mo is cold outreach — i.e., he concluded
self-serve alone won't get there.

### Direction: structurally deteriorating
Professional postings −35.8% (Q1'23→Q1'25); 29 consecutive months of white-collar
contraction; Appcast network click volume −20% YoY; Google AI search cut publisher organic
traffic 23–85%; **Indeed eliminated free organic visibility for single-source XML feeds
(Mar 2026)**; generalists hold 70%+ share. Distribution is collapsing exactly where an
automated board would need it.

### Verdict
$10k/mo by month 12 = plausible-but-hard (needs ~5 boards each matching a 4-year-old
1.4M-pageview property, from zero, against a collapsing channel). **$50–100k/mo = unlikely
without a sales function** ($50k = 1.2x RemoteOK's entire revenue). **Rejected as an
aggressive bet.** Residual value: our ATS-crawling actors sell as *data tools to the
~50,000 existing boards and recruiters* (picks and shovels) rather than running boards.

---

## Market 3 — Gov/regulatory data alerts: the wedge matters more than the market

### Size and ceilings
- Federal contract awards FY24: $773.7B; small-business primes $183B. Active SAM.gov
  registrations ~674k (T); **active small-business contractors ~85k** (down from ~149k in
  2009).
- Govcon market-intelligence TAM: **$400–700M/yr** (M). GovWin IQ alone ≈ $168M/yr implied
  (~5,800 customers × ~$29k avg — Vendr transaction data for pricing (T-high), vendor
  claim for count (T-low)). BGOV $7.5–15k/seat. GovTribe $1,350–4,000/yr. HigherGov
  $500–2,500/yr.
- Low-end self-serve segment ($19–199/mo: Fed-Spend, GovContractFinder, PermitStack)
  **exists but is unvalidated — no disclosed-revenue indie operator found.**

### Verdict per target
- **$10k/mo by month 12: the most reachable target in either market — 127–204 subscribers
  at $49–79/mo = 0.15–0.24% of active small contractors, and the entire prospect list is
  publicly downloadable from SAM.gov.**
- $50k/mo = ~630 subscribers (0.74%) — plausible; $100k/mo likely requires upmarket
  pricing (sales) or adjacent expansion.

### The three warnings
1. **DOGE contraction targets exactly this buyer**: 13,000+ contracts (~$61B) terminated;
   small businesses hit hardest; the contractor base was already shrinking. (Offset:
   defense +13% FY26 — mix shift, not disappearance.)
2. **The automated playbook is already deployed here**: 15+ recent self-serve entrants
   (Fed-Spend, SamSearch, BidSparq, GovDash, Sweetspot, …) all running comparison-SEO.
   **Federal opportunity alerts specifically is commoditized.**
3. Free authoritative substitutes (SAM.gov/USAspending) + conservative reference-driven
   buyers = trust discount for a faceless automated brand.

### Where aggression IS justified — the under-attacked wedges
- **Permit/license monitoring**: established willingness-to-pay (Shovels ~$300/mo API,
  BuildZoom, Construction Monitor since 1992; self-serve entrants at $19/mo), clear B2B
  ROI (manufacturers/distributors/contractor sales teams), only ~3 automated entrants.
  Segment ≈ $100–250M/yr (M).
- **SLED (state/local/education) + grants monitoring**: fragmented across 90,000+
  jurisdictions — **exactly the fragmentation an agent factory can index and incumbents
  can't cheaply match** — and GovWin charges $20–42k/yr for SLED coverage, leaving a
  massive price umbrella.
- **Avoid**: consumer recall alerts ($2–5/mo ARPU vs free gov substitute, zero traction
  evidence anywhere), court records (free nonprofit incumbent), clinical trials
  (enterprise-only, liability).

---

## Merged verdict for the 80/20 question

**The factory-superiority thesis survives, but only pointed at the right axis.** In every
market examined, *production* is already commoditized — the 6.75x Apify supply explosion
and the 15+ govcon clones are the market saying so. Superiority that still converts to
share:
1. **Maintenance-under-breakage at near-zero marginal cost** (keeping 500 collectors alive
   through site changes — the thing the 98-actor case study called "not passive income").
2. **Fragmentation coverage** (90,000 SLED jurisdictions; long-tail niches no human team
   can afford to index).
3. **Distribution mechanics** (store SEO, schema, MCP/x402 surfaces — optimizable,
   measurable, and most competitors haven't).

**Ceiling-vs-target check:**
| Target | Supported? | By what |
|---|---|---|
| $10k/mo @ 12 months | **Yes, two independent paths** | Apify top-30 rank (~70–75%); or ~150 alert subscribers |
| $50–100k/mo @ 3 years | **Yes, conditionally** | Requires the off-platform DaaS ladder + the SLED/permits wedge; NOT achievable inside Apify's pool or job boards |

**Portfolio implication:** Surface 2 changes from job boards to **permits/SLED/grants
monitoring**; job boards demoted to a data-customer segment; federal-opportunity alerts
demoted to a feature (one more feed on the alerting spine), not a product.
