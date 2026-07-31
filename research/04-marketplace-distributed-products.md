# Research Report 4 — Divergent Pass A: Marketplace-Distributed Digital Products

> Produced by an Opus research agent, 2026-07-31, explicitly excluding travel and web-game
> portals (covered in reports 1–2). WebFetch was proxy-blocked; all findings are WebSearch
> synthesis. Source tiers: [P] primary/official, [S] credible secondary, [C] content-farm
> (treat numbers as marketing fiction until verified). Benchmark to beat: *web games →
> CrazyGames: self-serve, days-to-feedback, $200–2k/mo per good title, first dollar 4–10 wks.*

## Headline

Most marketplace rails are worse than the CrazyGames benchmark; several are lottery tickets
with median ≈ $0. The pass's genuine discovery is a rail not on the original list:
**Apify Store** — which matches the abstract thesis almost perfectly and arguably beats the
benchmark.

---

## 🥇 Apify Store — scraper/agent-tool marketplace (BEATS the benchmark)

You publish "Actors" (containerized scrapers / API-wrappers / automations). Apify hosts,
bills users per result/event, handles payments, and lists them in a store that ranks on
Google for long-tail "X scraper / X API" queries. Actors are also exposed to AI agents via
Apify's MCP server — one artifact monetizes human AND agent demand.

- **Agent-automatable supply: 5/5.** The unit is a small Node/Python container with an input
  JSON schema and a README — the most LLM-tractable artifact on the entire list.
- **Approval friction: 4.5/5.** Self-serve publish button; no human gate for standard Actors
  (only full-permission Actors need approval) [P]. An algorithmic quality score gates
  *ranking*, not publishing. **No AI-content policy at all.**
- **Payouts: 4/5.** 80/20 split after platform compute costs [P]. Usage-based recurring.
  ~$20 PayPal / $100 bank thresholds, monthly. Apify claims >$1M/month total developer
  payouts [S, unverified] and top independent creators >$10k MRR [P but recruiting page —
  discount]. **Rental pricing model dies Oct 2026 — use pay-per-result/pay-per-event.**
- **Saturation/edge: 4.5/5.** 24–30k public Actors but demand is infinitely long-tail (every
  site/API is a separate keyword). Best field report: **98 Actors shipped in 6 months →
  855 monthly users; cross-discovery "kicked in hard" months 5–6** [P — Apify's own blog,
  selection-biased; author withheld the revenue figure — yellow flag]. Quote: "three
  reliable Actors out-earn ten unmaintained ones."
- **Time to first dollar: days-to-weeks** — faster than CrazyGames (no portal deal cycle).

**Kill risk — the maintenance treadmill.** Scrapers break when targets change; issue volume
scales with usage. 100 Actors = 100 breakage surfaces. **The thing to prototype first: can
an agent auto-detect + auto-repair a broken Actor from a failed-run signature? If yes, this
is genuinely defensible; if no, it collapses under support load at ~30–50 Actors.**
Also: scraping-ToS gray zones per target; compute costs can make mispriced Actors net $0;
platform-concentration risk (Apify is private and much smaller than Shopify/Google) —
hedge by cross-listing to RapidAPI.

Key sources: docs.apify.com/platform/actors/publishing/publish ·
help.apify.com (make money publishing) · blog.apify.com/building-98-actors-on-apify-store ·
docs.apify.com/actors/publishing/quality-score

## 🥈 Shopify App Store (best ceiling, wrong clock)

- **Payouts 5/5 — best on the list**: 0% rev share on first $1M (now LIFETIME, not annual —
  changed June 2025), then 15%. Recurring merchant-billed MRR.
- **Approval friction 2/5 — the binding constraint**: 3–5+ weeks before a reviewer is even
  assigned (submission surge attributed to AI-assisted app creation). 18,062 apps,
  +52% YoY new additions.
- **Median listed app earns <$1,000/month**; top 10% $5k–50k MRR. Discovery: >70% of
  installs start in store search; algorithm heavily weights *recent* review velocity.
- Real apps carry OAuth, GDPR webhooks, billing API, uptime and support obligations —
  a live service, not an artifact.
- **Verdict: not a factory play — a "1–2 concentrated bets" play.** Use the factory to
  *research* niches (scrape the app store for review-velocity gaps), then build 1–2
  properly. First dollar 3–6 months.

## 🥉 Atlassian Marketplace / Forge (fattest incentives, slow B2B clock)

- **From Jan 1 2026: 0% revenue share on Forge earnings to $1M lifetime**; "Runs on
  Atlassian" apps can take **100%** of Marketplace revenue [P]. Connect legacy rises to 25%.
- Atlassian is bribing devs through a Connect→Forge migration that left coverage gaps;
  far less crowded than Shopify/Chrome; per-seat B2B pricing → real MRR at low installs;
  in-product discovery is a genuine rail.
- Partner registration + security review; 30-day trial cycles; 3–6 months to first dollar;
  higher support expectations. Prosumer-adjacent-B2B rather than consumer.

## Honorable mentions

- **VS Code Marketplace**: paid extensions at a reported 5% fee [C — verify in Microsoft's
  publisher agreement], 30M+ users, thin paid competition, self-serve publish. Best
  cost-to-test after Apify, but every revenue figure found is content-farm-grade.
- **Obsidian**: May 2026 launched "Obsidian Community" directory + dev dashboard +
  automated review + "paid" labels; 120M plugin downloads; native monetization plausibly
  imminent. **Option value — watch, don't build.**
- **Unity Asset Store**: 70/30, editor tools are agent-automatable; moderate; Epic's Fab
  is new competition. Cheap probe at most.
- **ChatGPT Apps SDK**: directory + monetization "planned," rev share TBA. Highest option
  value, currently pays $0. Correct play: keep artifacts MCP-exposed so we're
  pre-positioned at near-zero marginal cost. Do not build *for* it.

## Explicitly ruled out (median ≈ $0 or policy-hostile)

| Rail | Dispositive reason |
|---|---|
| **Mobile app stores** | Apple's June 8 2026 rewrite of guideline 4.3(b) explicitly authorizes *removal* of low-engagement / "low-effort AI-generated" apps — a rule written against the factory strategy. Google Play: 12 testers × 14 continuous days human gate per new personal account. Utility-app AdMob eCPMs sit at the bottom of the range. |
| **Etsy digital downloads** | June 2025 Creativity Standards deleted the templated-design exception; mandatory AI disclosure; aggressive automated enforcement with false positives. A factory = a suspension machine. |
| **AI music → Spotify** | 75M tracks removed in 12 months to Sep 2025; spam filter targets mass uploads/metadata SEO — volume *is* the detection signal. Deezer: up to 85% of AI-music streams fraudulent. DistroKid bans "mass-generated spam." |
| **Adobe Stock AI images** | Observed $0.14/image month 1; most images earn <$5 lifetime; infinite AI supply vs fixed demand. |
| **Steam cheap games** | Median 2025 release grossed **$249**; >40% of releases don't recoup the $100 fee; discovery requires wishlist marketing. (Steam is otherwise the *friendliest* AI-disclosure regime.) Strictly dominated by web portals. |
| **Chrome Web Store** | **Median extension has ~9 users**; 70–76% have <100. Not a demand rail — a hosting service. Silent affiliate injection banned since June 2025. |
| **Gumroad** | Explicitly not a marketplace; median creator $72/month; top 1% take 99.5% of revenue. Fine as a checkout layer only. |
| **OpenAI GPT Store rev-share** | Still an invite-only US pilot, not accepting new builders — inaccessible to a cold-start entrant by definition. |
| **Figma Community** | Selling is invitation-only, requires prior free-resource traction. |
| **Slack / Salesforce AgentExchange** | "Private offers" = a sales-team motion by definition. |
| **Poe, Raycast, n8n templates** | No material or no monetization rail. |
| **WordPress plugins / Envato** | ~80% of plugin companies flat/declining; Envato cuts all authors to flat 50% July 2026; alleged directory-search rewrite killed niche-plugin ranking [unverified but load-bearing]. Commodity plugins are dying and a factory produces commodity plugins. |

## Unverified / gaps
1. All WebSearch-only; zero primary sources opened.
2. **Apify's new-entrant revenue distribution is unknown** — before committing, scrape the
   store (public "Store Analyzer" actors exist) and build an earnings distribution from run
   counts × posted prices.
3. VS Code 5% fee; Figma commission (15% vs 40% contradiction); wordpress.org algorithm
   change; Apple March 2026 "vibe coding" block — all unverified.
4. Not investigated: Wix, Squarespace, BigCommerce, GoHighLevel, Discord App Directory,
   Roblox UGC, Microsoft 365 add-ins, Airtable, Framer, Zapier directory.
