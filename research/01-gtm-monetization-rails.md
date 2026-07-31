# Research Report 1 — Automatable GTM / Monetization Rails

> Produced by an Opus research agent, 2026-07-31. Web fetches to primary sources were blocked
> at the egress proxy in this session, so figures come from search-result synthesis; every
> number should be verified in the merchant dashboard before building on it. Unverified items
> are flagged inline and consolidated at the end.

## Scope

Question: for a consumer-facing, cash-flow-generating website business with NO sales team and
NO business development, which monetization routes ride on existing self-serve rails (affiliate
networks, public APIs, ad networks, marketplaces)? Ranked on supply access, approval friction,
payout economics, competition/defensibility, and time to first dollar.

---

## Ranked shortlist

### 1. Web-game production → CrazyGames / own portal + game ad networks

**Supply access** — You *are* the supply; no API dependency. Distribution rails: CrazyGames
developer portal (self-serve upload + SDK), GameDistribution, itch.io. Ad monetization on an
own portal via AdinPlay (acquired by Venatus 2023), Applixir, or AdSense baseline.

**Approval friction — sharply bifurcated (key insight):**
- **CrazyGames: genuinely self-serve.** Submit HTML5 build via developer portal, integrate the
  SDK, supply metadata. No audience prerequisite. (docs.crazygames.com/requirements/intro)
- **Poki: NOT self-serve — effectively BD.** Hand-picked curation, direct calls with
  developers. Gate: Player Fit Test (125 of 500 players must play ≥3 min), then a Web Fit Test
  running 5–7 days. (sdk.poki.com/poki-quality-guidelines)
- **itch.io: zero friction**, near-zero distribution.

**Payout economics**

| Platform | Dev revenue share | Payout terms |
|---|---|---|
| Poki | 50/50 on Poki-sourced traffic; **100% to dev on traffic you bring yourself** | Wire or PayPal |
| CrazyGames | ~60% ad rev / 70% purchase rev (from 2026 GameMaker jam terms — NOT published in main docs, UNVERIFIED for standard deals); optional 2-month exclusivity → +50% rev share | €100 minimum, Tipalti, ~NET 60 |
| GameDistribution | 33% of net — materially worse | — |
| itch.io | Dev sets split (default 10% to itch) | 7–14 days |

Portal scale: Poki ~60M MAU / 1B monthly plays; CrazyGames ~35M MAU. Reported realistic
outcome for a *first* web game: $500–$3,000/month (single secondary source — treat as
optimistic).

**Competition & defensibility** — Saturated in aggregate, but distribution is
**portal-algorithm-driven, not Google-driven** — the decisive advantage in 2026. An agentic
operation's edge is *shots on goal*: produce and A/B-test many small games cheaply, let the
portal's recommender find winners, kill losers. Revenue is per-play ad inventory, compounding
with catalogue size.

**Time to first dollar** — **4–10 weeks** (build → SDK → submit → approval → €100 threshold).
Poki path: 3–6 months.

**Verdict: strongest fit for an automated, no-BD operation — route through CrazyGames, not Poki (initially).**

### 2. Travelpayouts-powered interactive travel data tools

**Supply access — best-in-class self-serve in travel.**
- Flights Data API + GraphQL: token available immediately after signup, no restrictions.
  Docs: travelpayouts.github.io/slate; playground at api.travelpayouts.com/graphql/v1/playground.
- **Critical constraint**: Data API returns cached prices from Aviasales/Jetradar user searches
  in the last 48 hours (stored 2–7 days). Travelpayouts explicitly recommends using it to
  generate static pages. The Live Search API is gated by minimum traffic.

**Approval friction — lowest in travel.** No minimum traffic to sign up; free. Some brand
programs connect instantly, others need approval — start with no-approval programs.

**Payout economics**
- Network passes through ~50–70% of revenue it receives. Net effective: flights ~1.1–1.6% of
  booking value; **hotels ~4–7%**. WayAway: ~1.2% on tickets + fixed fee per WayAway Plus
  membership sale. +10% uplift above $3,000/month. $50 minimum payout, monthly.
- Scale proof: 11 years operating, $63M+ paid to ~400K partners. All one-off, no recurring.

**Competition & defensibility** — Saturated at the "deals blog" layer. Defensibility is in
**stateful tooling**: price-history charts, multi-origin "where can I fly for $X" solvers,
fare-drop alert emails creating direct/return traffic. The 48h cache is real demand-side
search data most competitors never touch.

**Time to first dollar** — 6–12 weeks. Flight EPC is poor; hotels carry the P&L.

### 3. eSIM / VPN / travel-insurance comparison

**Supply access** — Pure link-out digital products on Impact/Awin/ShareASale + direct.

**Approval friction — low.** SafetyWing: no website required, ~5-min signup. eSIM brands on
standard publisher review. VPN is the most permissive affiliate category.

**Payout economics**

| Program | Rate | Cookie | Recurring? |
|---|---|---|---|
| Saily (Nord) | 15% | ~30d | No |
| Holafly | 10% (top affiliates to 20%) | 30–60d | No |
| Airalo | 8% (some sources 12% — conflicting) | ~30d | No |
| NordVPN | 100% (1-mo) / 40% (1–2yr) new | 30d | **YES — 30% renewals** |
| Surfshark | flat 40% new | — | No |
| ExpressVPN | $13/$22/$36 flat | 90d | Disputed |
| SafetyWing | 10% + commission on repeat purchases within 12 months | — | Quasi-recurring |

NordVPN renewals and SafetyWing repeat-purchases are the only true recurring lines outside SaaS.

**Competition & defensibility** — eSIM comparison heavily contested. Defensible angle:
**continuously maintained structured pricing database** (per-country, per-carrier, per-GB) — a
maintenance burden that defeats human bloggers and satisfies Google's "real utility, accurate
data" carve-out.

**Time to first dollar** — 4–8 weeks. **Best revenue-per-visitor in the shortlist** (a $50 eSIM
at 15% beats a $500 flight at 1.2%).

### 4. Tours & activities via Viator (Tripadvisor)

- **Genuinely self-serve API**: affiliate account → immediate Basic Access to full content
  endpoints (products, availability, pricing, reviews). No fees. Booking endpoints restricted
  to merchant-of-record partners; sales complete on Viator.com. (docs.viator.com/partner-api/affiliate/technical)
- ~8% commission (sources cite 8–12% tiering). GetYourGuide alternative: 8%, ~30d cookie.
  Basket $50–$300 → $4–$24/booking — far better than flights.
- Edge: live, filterable, availability-aware experience finders — exactly Google's
  "real utility" carve-out. Time to first dollar: 6–10 weeks.

### 5. SaaS recurring-commission affiliate

- Kit/ConvertKit 30% recurring, Leadpages 30%, SE Ranking 30% lifetime + 120d cookie,
  Unbounce 20% lifetime + 120d cookie. The only genuinely compounding option.
- **Most exposed vertical to AI Overviews** ("best email tool" queries answered inline).
- 3–6 months to first commission, 12–24 months to meaningful MRR. Slowest ramp, best terminal value.

### 6. Booking.com — VERIFIED degraded; platform-risk case study

- **May 2025 "Bookinggeddon"**: terminated thousands of smaller affiliates with 30 days'
  notice (retention threshold ~€1,000+/month commissions), driven by a $400–450M cost cut.
  (Skift 2025-05-30; PhocusWire)
- New/small publishers now routed to CJ (Europe) / Awin (NA, APAC). ~4% on accommodations.
- **Do not make any single OTA a load-bearing revenue line.** Reachable more safely as one of
  Travelpayouts' 100+ brands.

### 7. Amazon Associates

- Product Advertising API requires 3 qualifying sales before credentials. Must make 3 sales
  in 180 days or account closes. ~1–20% by category (Electronics 3%, Books 4.5%); 24-hour
  cookie — worst unit economics of any program here.
- Worst-hit category by AI Overviews. **Reported (UNVERIFIED, high-stakes): operating
  agreement now restricts use of Program Content/Special Links in connection with generative
  AI, and (April 2026) requires "commentary, analysis or transformation for additional
  value."** Read the operating agreement before building anything on it.
- Verdict: supplementary rail at most.

### 8. Skyscanner — effectively closed to new entrants

- Reported (UNVERIFIED, primary pages 403'd): affiliate program ~5,000 unique visitors/month
  minimum; Travel API 100k+ monthly traffic, "established businesses" only. Via Impact.
- **Fails the no-BD cold-start test.** Use Travelpayouts instead.

**Related — flight-API supply landscape just got worse:**
- **Amadeus Self-Service is DEAD**: portal decommissioned and all API keys disabled
  2026-07-17 (two weeks before this research). No free production tier remains.
- **Kiwi.com Tequila: invitation-only** for new partnerships.
- **Duffel**: pay-as-you-go but a *booking* API (you become merchant of record) —
  disqualifying for a no-ops business.
- **Net: Travelpayouts and Viator are the last two meaningful zero-gate travel supply APIs.**

### 9. Event tickets / hosting / credit cards — mostly rejected

- Ticketmaster $0.30 flat/sale (pointless); StubHub 3.2%; Vivid Seats 6%. Ticketmaster
  Discovery API is free — good for a product, bad as a revenue line.
- Hosting: Hostinger 40–60% (~$57/referral) but requires 1,000+ monthly visitors — fails cold start.
- Credit cards: $10–$100+ per action but YMYL/compliance-heavy — hardest vertical for an
  unsupervised agent to operate safely.

---

## Cross-cutting risk: the SEO channel is structurally impaired

- Organic CTR drops ~61% when an AI Overview appears (1.76% → 0.61%, Seer).
- Ahrefs: 58% lower CTR on top-ranking page for AIO keywords. Pew: 8% vs 15% click rate.
- ~60% of Google searches end with zero clicks (SparkToro 2026). AIOs on ~48% of searches.
- **March 2026 core update: sites publishing hundreds/thousands of AI pages without
  editorial oversight saw 50–80% traffic drops.**
- Google's "scaled content abuse" enforcement applies equally to AI, human, and hybrid
  production. Carve-out: programmatic pages survive when they provide **real utility,
  accurate data, and differentiated content**.

**Implication: any candidate whose traffic thesis is "rank AI-written articles on Google" is
structurally impaired in 2026.** This is why the game-portal model ranks first.

## Network onboarding notes

- **Awin**: $5 refundable deposit; no network-wide traffic minimum but advertisers apply
  their own thresholds. ShareASale has merged into Awin.
- **CJ**: prefers site 3+ months old with real traffic.
- **AdSense**: wants 15–20 substantive posts; sites under 3 months face higher rejection;
  About/Contact/Privacy/Terms pages required (missing = #1 rejection cause); 1–3 weeks.

---

## Final ranking for an agent-run business

1. **Web games → CrazyGames** (+ own portal later; Poki as an upgrade once a human can do the
   curation calls). Only model where distribution does not depend on Google. Fastest first
   dollar (4–10 weeks). Immune to the AI Overviews collapse.
2. **Travelpayouts-powered interactive travel tools** (weight hotels 4–7% + WayAway Plus fixed
   fees, not flights; pair with Viator 8% for activities). Last zero-gate travel rails standing.
3. **eSIM / VPN / travel-insurance comparison** — best revenue-per-visitor; only recurring
   lines outside SaaS; SafetyWing is the lowest-friction approval found anywhere.

**Portfolio note:** #1 and #2/#3 are close to uncorrelated (portal-algorithm traffic vs
search traffic; ad revenue vs affiliate revenue). Running both hedges the largest risk —
continued Google referral decay through 2026–27.

## Unverified items to confirm before committing

1. Skyscanner traffic thresholds (all secondary).
2. **CrazyGames actual standard revenue share** — the single most important number to confirm.
3. CrazyGames exclusivity terms (+50% for 2 months — mechanics unconfirmed).
4. Amazon Associates full rate card and generative-AI clauses (read the operating agreement).
5. VisitorsCoverage commission (sources contradict: "up to 40%/$150" vs "up to 15%").
6. Airalo rate (8% vs 12%).
7. ExpressVPN recurring status.
8. Travelpayouts Live Search API traffic threshold (number never stated publicly).
9. Real RPM/eCPM figures for web-game ads (no primary data; "$500–$3,000/month first game"
   is a single secondary source).
