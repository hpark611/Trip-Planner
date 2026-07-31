# Research Report 5 — Divergent Pass B: Aggregator / Data-Product Models (Non-Travel)

> Produced by an Opus research agent, 2026-07-31, explicitly excluding travel and games.
> WebFetch was proxy-blocked; all findings are WebSearch synthesis — every number is
> directionally reliable, individually unverified. Load-bearing unverified items marked
> [VERIFY]. Benchmarks to beat: *Travelpayouts (instant API, hotels 4–7%, 6–12 wks)* and
> *eSIM/VPN (8–15%, recurring on renewals, 4–8 wks)*.

## Cross-cutting findings that reshape the ranking

1. **Amazon closed the door on cold-start price tracking.** PA-API 5.0 retired May 2026;
   the successor Creators API requires **10 qualifying referral sales in the previous 30
   days, ongoing**. The Keepa/CamelCamelCamel pattern is structurally closed to new
   entrants; Keepa's moat is now regulatory-shaped. [VERIFY exact sunset date]
2. **Display-ad rails got dramatically easier**: Raptive threshold now 25,000 monthly
   pageviews (was 100k), RPM $18–50+; Mediavine Journey at 1,000+ sessions; Ezoic no
   minimum. A tool site can reach a premium ad rail at achievable traffic — this materially
   improves every "free data + ads" play.
3. **2026 search confirms round 1**: 58.5% of searches end without a click; AI-Mode
   zero-click is 93%. Surviving formats: "product configurators, calculators, comparison
   tools — experiences AI cannot replicate in a text response." **Downweight any vertical
   whose demand is a single informational query; upweight saved state, recurring alerts,
   and login-gated subscriptions.**

---

## 🥇 Programmatic niche job boards (ATS-crawl + CPC backfill + email alerts)

**The standout self-serve supply story of the entire research program.** Two free, ungated
channels:

- **ATS public endpoints — no auth, no key, no account**: Greenhouse
  (`boards-api.greenhouse.io/v1/boards/{company}/jobs`), Lever
  (`api.lever.co/v0/postings/{company}`), Ashby, Workable, Recruitee, Personio. These exist
  so customers can embed job boards on their own sites; they return title, location, type,
  apply URL, metadata.
- **Aggregator backfill feeds**: Adzuna, Jooble, Talroo, Talent.com. ⚠️ Adzuna's *developer*
  API forbids ongoing commercial aggregation without written consent — use the
  partner/backfill program instead. [VERIFY per-platform ATS ToS]

**Why it's agent-native:** the ATS channel is a long-tail enumeration problem — discover and
continuously poll thousands of company board slugs, normalize six schemas, dedupe, geocode,
detect staleness. Exactly what an agent does natively and a human blogger cannot do at all.
**The clearest structural edge found anywhere in this pass.**

**Economics:** backfill CPC pays **$0.05–$2.00 per click — from the click, not from a
purchase** (skips conversion-rate uncertainty entirely). Jooble pays CPC/CPA monthly Net45.
Proven solo benchmark: **MoAIJobs $2.3k/month at ~99% margin**; established niche boards
$10k+/mo — but the higher tiers (job-post fees $50–600, employer subs $99–999/mo, resume DB)
require selling to employers. **A no-BD operation is capped near $2.3k/mo until self-serve
Stripe job-posting kicks in on applicant volume.**

**Distribution:** Google for Jobs via JobPosting JSON-LD + sitemap (fast indexing) — free
but dual-edged (Jobindex lost 20% of traffic to Google's own service and filed an EU
antitrust complaint). **The email list is the durable asset.**

**Risks:** EU AI Act makes AI *candidate scoring* high-risk — ship search + alerts, not
scoring, and/or geo-scope to US. Not YMYL. No single counterparty can terminate you (six
ATS sources + multiple backfill programs). **Time to first dollar: 4–8 weeks.**

## 🥈 Freemium alert SaaS on free government/regulatory feeds

**Supply — completely ungated, statutory publication obligations (Open Government Data Act
2018), the lowest platform-termination risk in the research program:**
- **SAM.gov** (free key, ~10 business days) — every federal contract opportunity >$25k;
  **USAspending** (no auth); **grants.gov**.
- **NHTSA** recalls/complaints/VIN decoder — no key; recalls appear within 1–3 business days.
- **openFDA** (drug/device/food enforcement back to 2004); **USDA FSIS** recall API.
- **DOL OFLC LCA files** (H-1B salary data, public record — proven by h1bdata.info's 4.8M
  records and Levels.fyi).

**Model:** saved searches behind a login that email when *new* matter appears. Google cannot
pre-answer "notify me when a contract matching my NAICS codes posts" — **the lowest AI
Overview exposure of any consumer-facing option.** Price point validated by GovConAPI
(free tier → $19/mo). **Time to first dollar: 2–6 weeks** — a $19–49/mo subscription needs
~10 paying users, not 25,000 pageviews. Revenue recurring by construction.

**The agent edge is maximal:** federal feeds are schema-unstable and inconsistently
formatted; continuous normalization, entity resolution, dedup and change detection *is* the
product. **Caveats:** narrower TAM; gov-contract buyers are small businesses (slightly
outside pure "consumer"); US-only. Hedge: run two feeds (contracts + recalls) off one
alerting spine. [VERIFY current api.data.gov uptime/2026 access changes]

## 🥉 Crypto market-data alerts + exchange revenue-share (highest payout, highest variance)

- **Supply:** CoinGecko Demo API free — 30 calls/min, 10k/mo, and **no credit deduction for
  unchanged cached responses** (ideal for polling/alerting).
- **Payouts — the only rail that decisively beats both benchmarks:** exchanges pay
  **20–70% of trading fees, lifetime/recurring** (Binance 50% lifetime spot, 90d cookie;
  Bybit 30–50%; MEXC 60–70%). 5–10x the reference cases on lifetime value.
- **Why third:** ❌ regulatory exposure is the gating unknown — geo restrictions (notably
  US), UK FCA financial-promotions regime, YMYL-adjacent. **[VERIFY: which programs accept
  publishers in the founder's jurisdiction — this single question decides viability.]**
  ❌ exchange counterparty risk; ❌ saturated head (CoinGecko/CMC/DefiLlama), mercenary
  audience. Time to first dollar: 4–8 weeks if eligible.

## Honorable mention — US broadband availability lookup (FCC BDC)

Supply A+ (address-level federal availability data, public API, no key), query class A
(address-input tool — structurally AIO-proof), incumbents prove the model (BroadbandNow is
explicitly affiliate-supported on this exact data). Fell out of the top 3 only because **no
hard per-order ISP commission figure could be sourced** and major ISP routes are labeled
"partnership" (a BD motion). **If a self-serve ISP affiliate rail with real payouts
verifies, promote above crypto** — none of crypto's regulatory tail risk.

## Explicitly rejected, with dispositive reasons

| Vertical | Reason |
|---|---|
| Amazon price tracking | Creators API needs 10 sales/30 days ongoing — cold-start impossible |
| Collectibles pricing (LEGO/TCG/retro) | eBay Marketplace Insights API restricted to major partners; findCompletedItems decommissioned Feb 2025; TCGplayer API closed. Incumbents (BrickEconomy, PriceCharting) hold sold-price archives that can no longer be legally reassembled — a true moat; do not attack. Indie TCG-price APIs are scraped-data resellers with unclear legal footing. |
| Pharmacy / GoodRx model | GoodRx developer ToS reportedly: "Placing GoodRx alongside other drug pricing programs is expressly prohibited" — forbids the comparison product itself [VERIFY, but dispositive if accurate]. Maximal YMYL. |
| Bank/deposit rate comparison | Maximal YMYL; Bankrate/NerdWallet/Forbes/Finder hold the SERP with decades of E-E-A-T. Dead for a newcomer, unambiguously. |
| Real-estate listings | 580+ US MLSs each with own licensing; Zillow/Realtor APIs partner-gated; a broker-license moat requiring BD across hundreds of counterparties. (Open niche: public rent/housing *statistics* — but no monetization rail.) |
| Lead generation (insurance/solar/home services) | $20–150/lead is real, BUT: TCPA statutory damages $500–1,500 per record, 12+ state mini-TCPA laws, suits +95% YoY, >80% proceed as class actions, liability travels upstream to the publisher of record. **Uninsurable tail risk for a solo agent-run operation. Rejected on risk, not economics.** |
| Event tickets / concert alerts | Ticketmaster pays **$0.30 flat/sale** (0.2% on a $150 ticket); Vivid Seats 0.8–1.6%; only StubHub's 4% is workable. Bandsintown + Songkick (Suno-owned since Nov 2025) already occupy the alert niche. Great free API, no business. |
| UK/EU energy switching | £15–40/switch is real, but Ofgem Confidence Code accreditation (~11 sites) is a practical requirement and tariff data isn't self-serve. |
| Sportsbook affiliates | Per-state licensing across 38 jurisdictions; CT bans CPA, IL bans revshare. (Clean variant: fantasy/analytics subscription tools on excellent free APIs — BALLDONTLIE free tier needs no key — but that's consumer SaaS with seasonal churn, mid-ranked.) |
| Browser-extension price trackers | Honey/MegaLag fallout: Rakuten terminated Honey Jan 2026 (~2,000 merchants); Chrome policy change Mar 2025 targets affiliate link-swapping; 20+ class actions. Radioactive. |
| Streaming availability (JustWatch model) | Viable but structurally capped: TMDB's watch-provider data is licensed *from* JustWatch [VERIFY commercial terms]; "where to watch" is a canonical AIO-answered query; ~95% of the traffic is existing subscribers you can't monetize; JustWatch itself (60M MAU) monetizes via a B2B sales arm — proving the affiliate rail doesn't carry the vertical. |
| Domain/tech-lookup data tools (BuiltWith model) | Genuinely good: self-collected supply, $15–295/mo self-serve SaaS precedents, lowest AIO exposure, agent-native recrawl. But B2B/prosumer buyers need credibility signals a cold-start anonymous operator lacks — drifts out of the consumer frame. Bench. |

## Verification queue
1. GoodRx ToS exclusivity clause. 2. Amazon PA-API sunset date + Creators API threshold.
3. TMDB commercial terms on JustWatch-sourced data. 4. Adzuna commercial-use consent.
5. ATS public-endpoint ToS for each of six platforms. 6. Crypto affiliate eligibility in
founder's jurisdiction. 7. ISP per-order commission rates (would promote broadband play).
