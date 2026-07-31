# Research Report 2 — Distribution Channels Viable for Automated Content (mid-2026)

> Produced by an Opus research agent, 2026-07-31. Primary-source fetches were blocked at the
> egress proxy; findings synthesized from search results. Many 2026 sources are SEO-vendor
> blogs recycling each other; original research houses (Seer, Ahrefs, Pew, SE Ranking, 5W)
> are named where applicable. `[UNVERIFIED]` flags soft claims; consolidated list at the end.

---

## Channel 1 — Programmatic SEO / scaled content

**Verdict: VIABLE-FOR-AUTOMATION only as "programmatic tools on a proprietary dataset."
Pure article-shaped pSEO is DEAD.**

- Google's scaled-content-abuse trigger is *purpose and utility*, not automation or AI.
- Reported 2026 enforcement: March 24–25 spam update + March 27 core update `[dates
  UNVERIFIED]`; AI content farms −60 to −80% traffic; **71% of affiliate sites saw ranking
  drops — worst-hit category** `[UNVERIFIED]`. Enforcement is algorithmic — no Search Console
  message, no appeal, no recovery path.
- Named failure patterns: (a) mass AI pages with no editorial review, (b) template-with-
  variable-substitution, (c) aggregation/scraping with no added context.

**What survives — the survivor signature is a structured dataset the page can't exist without:**

| Site | Scale | Reported result |
|---|---|---|
| Zapier /apps/ | 50k–590k pages | ~5.8M monthly visits |
| Wise currency pages | 260,000+ pairs | live-rate data auto-refreshes |
| Nomad List | ~1,000 city pages | real cost-of-living/weather/community data |
| Ahrefs /writing-tools/ | one tool subfolder | peaked ~1M US organic visits/month |

Survival bar: **≥3 unique data points per page at template level**, a functional element per
page (calculator/filter/comparator/map), dense internal linking, aggressive index-gating
(never dump 50k pages on a new domain), named author/entity + editorial layer.
Framing: the era of *pages as scale* is over; *products as scale* survives.

**Time to traction:** indexing 2–4 weeks; sandbox/hostAge effect 3–9 months for competitive
terms; realistically **6–12 months to first meaningful revenue on a new domain**. Ahrefs:
only ~5.7% of new pages reach top 10 for any keyword within a year.

**Risks:** silent algorithmic death; affiliate-category guilt-by-association; indexation
refusal (more common than penalty); 6–12 months of zero revenue.

## Channel 2 — AI Overviews / zero-click (a constraint, not a channel)

- Seer (5.47M queries): organic CTR on AIO queries 1.76% → 0.61%, **−61%**.
- Ahrefs (300k keywords): top page CTR −58% with AIO present. Pew: 8% vs 15% click rate.
- Queries *without* AIOs still saw −41% CTR. 83% of AIO searches end without a click.
  AIOs trigger on ~48% of tracked queries. Publisher Google referrals −38% YoY.
- Counter-signal `[UNVERIFIED, most decision-relevant number in this section]`: AIO-present
  CTR reportedly rebounded 1.3% (Dec 2025) → 2.4% (Feb 2026) — suggests a floor.

**Which queries still send clicks:**

| Query type | AIO trigger rate | Outlook |
|---|---|---|
| Informational | 36–89% (sources vary) | Worst hit |
| Question-format | 85.9% | Bad |
| **Comparison ("X vs Y")** | **95.4% — strongest trigger** | Bad despite commercial intent |
| Commercial | 8% | OK |
| Transactional / product / service | **3–5%** | Best preserved |
| Long-tail specific | low | Preserved |
| **Tools / calculators / original data** | low | "Less likely to be fully summarized" — an AIO can describe a calculator but cannot *be* one |

**Strategic read: the classic "best X for Y" affiliate article is the single
worst-positioned format in 2026** — 95.4% AIO trigger + named target of scaled-content
enforcement + named in Amazon's April 2026 policy. Three independent kill shots on one format.

## Channel 3 — LLM-referred traffic / GEO

**Verdict: viable as a free overlay; NOT a primary channel — volume is tiny.**

- AI platforms = **0.32% of all website traffic** (0.24% in 2025, 0.02% in 2024). 16x growth
  over two years, but you cannot build on 0.32% in mid-2026.
- Platform split (SE Ranking): ChatGPT ~75% (other methodologies: 92% of trackable referrals).
- Citation market brutally concentrated (5W index, 680M+ citations): **Reddit ≈ 40%** of
  aggregate citation frequency; Wikipedia second; YouTube third; top ~15 domains capture ~68%
  of all citations. A new independent site's citation ceiling is low — the highest-leverage
  GEO action is being *mentioned on Reddit/Wikipedia*, not optimizing your own pages.
- What works (Princeton/GaTech/IIT-Delhi GEO research, up to +40% visibility lift):
  **statistics addition, cite sources, quotation addition.** Plus: Bing Webmaster Tools
  (ChatGPT search leans on Bing), schema.org FAQPage/Article, named author, extractable
  answer paragraphs.
- Winning page types for AI traffic: homepages 31.3%, product 16.8%, service 11.4%, **blog
  articles only 11.3%** — entity/product pages win, not articles.
- **llms.txt: skip it** (ship for optionality at zero cost). Major crawlers don't fetch it;
  no measurable citation signal; 8.7% adoption in top-1000 sites.
- Risks: attribution broken; zero platform commitment.

## Channel 4 — Non-SEO automatable channels

- **Pinterest — viable-with-human-touch, declining.** API v5 supports programmatic pins;
  multi-year pin half-life; but volume automation triggers bot detection, "AI slop" moderation
  tightening, and referral quality declining. Secondary amplifier at best. Never direct
  affiliate links in pins.
- **Reddit — DEAD for automation; actively dangerous.** ML shadowbans (invisible,
  near-unappealable); AutoMod blanket-blocks affiliate domains; channel structurally requires
  a human identity. The irony: Reddit is ~40% of LLM citations — the highest-value place to be
  *mentioned* and the least safe place for an agent to *post*. Correct play: be mentioned by
  others.
- **YouTube/Shorts faceless automation — DEAD.** July 2025 "inauthentic content" policy;
  **Jan 2026: 16 channels terminated (35M subs, ~$10M/yr est.)**. Faceless isn't banned;
  mass-produced/templated is. Shorts RPM $0.01–$0.07 vs $3–$20+ long-form (~60x gap).
- **TikTok — DEAD for automation.** Creator Rewards bans AI content from monetization;
  C2PA detects synthetic media without self-disclosure; 2026 policy's named example of
  banned content is literally TTS-over-gameplay.
- **Email newsletters — viable as retention/compounding sink, NOT acquisition.** beehiiv
  network multipliers (2.75x etc. `[vendor marketing]`) multiply *existing* subscribers —
  referral loops on zero subscribers yield zero. Correct role: capture traffic from other
  channels into an audience immune to algorithm updates.
- **Telegram/Discord bots — viable but low ceiling**; hostile to affiliate links, no owned ad
  inventory. Retention surface, not acquisition.
- **Browser extensions — retention/monetization surface, not acquisition.** Chrome Web Store
  discovery requires usage signals a new extension doesn't have; pure chicken-and-egg.
- **Product Hunt / directories — one-shot spike** (top-3 of day = 5,000–15,000 visitors).
  Launch accelerant for a tool, worthless as ongoing channel.

## Channel 5 — Web games as distribution

**Verdict: VIABLE-FOR-AUTOMATION — the one real "borrowed audience" rail — with a hard caveat:
it's curated, and it doesn't feed your website by default.**

**The audience is real and enormous:** Poki 1B+ plays/month, ~100M monthly players (10M five
years ago), ~128M search visits/month; CrazyGames 50M+ monthly players, ~61M search visits.
**The platform's business model requires routing that audience to new games — no SEO-style
cold start.** Poki's developer-first economics reportedly took top studio revenue from ~$50k
to up to $1M/year.

**The gate is a quality gate, metric-driven:**
- Poki funnel: Playtesting → Player Fit Test (hours) → Web Fit Test (5–7 days, unpromoted) →
  Final Review. Promotion is *earned by retention/engagement metrics*.
- CrazyGames: QA feedback in **1–2 days**; two-stage Basic → Full launch; **no exclusivity** —
  ship the same build to every portal simultaneously. Technical: ≤50MB initial download,
  ≤250MB total, <1,500 files, 16:9 responsive iframe, stable physics across refresh rates.

**Poki's AI policy — the sharpest finding in this report:** games relying too heavily on
AI-generated content/templates "without adding distinct personality, polish, or innovation
may not meet Poki's standards"; games solely created with AI raise IP concerns; **developers
must be able to produce, on request, an overview of the creation process, prompts, and
iterations.** Poki has effectively built an audit-trail requirement for AI-made games. An
agent-operated studio can satisfy it (perfect logs) — but must design for it from day one.

**Economics:** dev keeps 50–80% depending on portal/exclusivity/performance. Typical
well-performing casual game **$200–$2,000/month**; portfolio economics, not lottery. Poki
gives **100% of revenue for users who arrive via your own traffic** — a direct incentive and
mechanism to bridge games → owned property. itch.io: most games <$100 lifetime.

**Time to traction: days to weeks — 10–50x faster than SEO. The decisive advantage.**

**Risks:** binary rejection per title; AI-provenance audit; volume-vs-quality tension;
portal ad-share not owned inventory; no Wordle-scale hit in 2026 — the **daily-return
mechanic** (Wordle/Connections/Strands format) is where durable engagement lives.

## Channel 6 — Interactive tools vs. articles

**Verdict: STRONGLY VIABLE. Best-evidenced strategic conclusion in this research.**

Four independent converging lines:
1. **Traffic magnitude**: Ahrefs' /writing-tools/ subfolder → ~1M US organic visits/month at
   peak; "one tool can rank for hundreds of keywords and earn traffic for years."
2. **AI resistance**: structural, not stylistic — an LLM can describe a calculator; it cannot
   execute one inside a chat answer. Articles are compressible; functionality is not.
   Informational AIO trigger up to 89% vs 3–5% transactional/tools.
3. **Link acquisition**: interactive content and original research are the top
   backlink-earning formats; ~2x engagement of static content.
4. **Policy safety**: a tool is prima facie evidence against "generated primarily to
   manipulate rankings"; satisfies AdSense's value bar and Amazon's "transformation" test.

**Factory must produce:** a working tool per page (client-side JS where possible), real
inputs → computed outputs, embeddable widget with attribution link (the backlink engine),
permalinked result URLs (each shared result = indexable long-tail page), fresh data layer.

`[UNVERIFIED]`: no clean head-to-head study of tool pages vs review articles on *affiliate
conversion rate* specifically — traffic durability/backlinks/engagement evidence is strong,
conversion evidence is not.

---

## ⚠️ Cross-cutting finding: monetization is deteriorating faster than traffic

- Display CPMs **−33% YoY** (Jan 2026); video −39%.
- Publisher ad request volume −32–41% YoY; publisher ad supply fell up to 40% in Q2 2026 as
  AI search choked the open web (Digiday).
- Thousands of publishers saw AdSense revenue fall 20–50% in Q1 2026.
- **Amazon Associates April 2026**: content must contain "commentary, analysis or
  transformation for additional value"; AI comparison pages with zero human input explicitly
  out of policy; a March 2024 clause prohibits Special Links "in connection with generative
  AI." Violations → immediate termination.
- **Implication: affiliate/ads on commodity content is the worst-positioned monetization
  model available.** Favor portal rev-share (games), high-intent transactional affiliate,
  sponsorships on an owned list, direct/freemium on tools.

---

## Ranked recommendation for a fully agent-operated business from zero (mid-2026)

1. **Web game portals (CrazyGames first, Poki later) as the beachhead** — only channel where
   the platform is commercially motivated to bring you an audience; quality gate iterable
   against the platform's own metrics; days-to-weeks feedback; portfolio economics matching
   agent shots-on-goal. Instrument AI-provenance logging before first submission. Build for
   daily-return mechanics. Honest caveat: portal rev-share, not owned inventory — a bridge
   and cash-flow source during any SEO cold start.
2. **Tool-shaped programmatic SEO on a proprietary dataset** — dataset → tool → pages, never
   the reverse. ≥3 varying data points per template; gate indexation; embeddable widgets;
   permalinked results. Explicitly do NOT build "best X for Y" articles. Budget 6–12 months.
3. **GEO as zero-cost overlay + email as the compounding sink** — statistics/citations/quotes
   on every page, Bing indexing, schema; email capture on every tool and game.

**Explicitly avoid:** Reddit posting, TikTok, YouTube Shorts automation. Pinterest and
extensions are secondary amplifiers at best.

## Consolidated unverified items

1. All primary sources unreachable (proxy 403s) — nothing read at source.
2. March 2026 update dates and impact figures (vendor blogs only).
3. Seer CTR rebound 1.3% → 2.4% — single vendor summary; deserves direct verification.
4. "60% of ~800 programmatic pages deindexed" — n=1 anecdote.
5. CrazyGames standard revenue split (60/70 from jam terms, not standard agreement).
6. Portal approval rates — not published anywhere.
7. Tools vs articles on affiliate *conversion* — unsupported by hard data.
8. beehiiv growth multipliers — vendor marketing.
9. AIO informational trigger rate (36% vs 89% definitional inconsistency).
10. "+23% conversion for AIO-referred clicks" — single vendor source.
