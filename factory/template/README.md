<!--
================================================================================
FACTORY STORE-LISTING TEMPLATE — read this comment, then delete it.

Our research is blunt about where the margin is: actor *construction* is commoditized
(store supply grew ~6.75x in 9 months while the payout pool grew ~1.7x; revenue per listed
actor fell ~$81 -> ~$20/mo; ~99% of actors get near-zero users). The two things that
separate a top-20 actor from the 99% are (1) niche selection and (2) **store-SEO metadata
plus a use-case-led README**. This file is therefore a revenue surface, not documentation.

THE SEO FIELDS THAT MATTER — canonical copies live in the front-matter block below.
They are ENTERED IN THE APIFY CONSOLE under Actor -> Publication -> SEO, not read from
this repo. We keep them here anyway so they are version-controlled, reviewable and
diffable; the publish checklist in /factory/README.md has "console SEO fields match
README front-matter" as a hard gate.

  seoTitle        <=60 chars. Format: "<Target> Scraper - <what you get> | <format>"
                  Lead with the exact noun phrase buyers type. Do NOT lead with our brand.
  seoDescription  140-160 chars. One concrete outcome + one differentiator + a verb.
  Title           The store card headline (<=40 chars is safest for mobile truncation).
  Description     The <=90-char store-card subtitle; first 60 chars carry the search snippet.

STRUCTURE RULE — use-case-led, not feature-led. The first screen must answer
"what job does this do for me", because store search traffic is long-tail intent traffic
("linkedin jobs scraper", "shopify product api"). Feature lists convert badly; a named
use case with a concrete output sample converts. Order below is deliberate:
  1. One-line value prop      6. Pricing + rationale
  2. Use cases (3, named)     7. Reliability / maintenance promise
  3. Quick start              8. Legal + fair use
  4. Input                    9. Related actors (internal cross-linking = the store's
  5. Output sample               documented discovery multiplier)
================================================================================
-->

---
seoTitle: "REPLACE ME — <Target> Scraper - Export <records> to CSV/JSON API"
seoDescription: "REPLACE ME — Extract <records> from <target> with <differentiator>. No login, pay per result, JSON/CSV/Excel export or REST API. Free trial run."
title: "REPLACE ME — <Target> Scraper"
description: "REPLACE ME — <=90 chars, noun-first store card subtitle."
categories: ["ECOMMERCE"]
keywords: ["<target> scraper", "<target> api", "<target> data export"]
---

# REPLACE ME — <Target> Scraper

Extract **<records>** from **<target>** as JSON, CSV, or Excel — or call it as a REST API
from your own code. No account on the target site, no browser automation to babysit.

> One-sentence proof of specificity: *"Returns <N> fields per record including <the field
> competitors omit>."* This sentence is the differentiator; if you cannot write it
> truthfully, the niche is wrong — pick another one rather than shipping a clone.

## What you can do with it

**1. <Named use case, e.g. "Feed a job board with fresh postings">**
<Two sentences: who, what they do with the output, why the manual alternative hurts.>

**2. <Named use case, e.g. "Track competitor pricing daily">**
<Two sentences. Mention the scheduling feature — recurring runs are recurring revenue.>

**3. <Named use case, e.g. "Build a lead list for outreach">**
<Two sentences. Mention the integrations that make the output land where they work:
Google Sheets, Zapier/Make, webhooks, S3.>

## Quick start

1. Click **Try for free**.
2. Paste one or more listing URLs into **Start URLs**.
3. Set **Max results** — you are billed per result, so this is your budget dial.
4. Run. Download from the **Storage** tab, or use the API endpoint shown after the run.

Also available to AI agents: this actor is exposed through the Apify MCP server, so an
agent can call it as a tool without any glue code.

## Input

| Field | Type | Default | Notes |
|---|---|---|---|
| `startUrls` | array | — | Required. Listing pages to scrape. |
| `maxResults` | integer | 100 | Hard stop; controls cost. |
| `maxRequestsPerCrawl` | integer | derived | Advanced ceiling on pages fetched. |
| `includeStats` | boolean | true | Appends one run-summary record. |
| `proxyConfiguration` | object | Apify Proxy | Use residential for protected targets. |

## Output

Keep this table generated from the extractor's `SCHEMA` export — they must not drift.

| Field | Type | Description |
|---|---|---|
| `itemId` | string | Stable id from the source page |
| `title` | string | Listing title |
| `url` | string | Canonical URL of the listing |
| `price` | number | Price, numeric, source currency |
| `scrapedAt` | string | ISO-8601 timestamp of extraction |
| `sourceUrl` | string | Page the record came from |

```json
{
  "itemId": "12345",
  "title": "Example listing",
  "url": "https://example.com/listings/12345",
  "price": 249.0,
  "scrapedAt": "2026-07-31T12:00:00.000Z",
  "sourceUrl": "https://example.com/listings?page=1"
}
```

Failed pages produce a structured record (`"#error": true`) instead of silently returning
nothing, so a broken run is visible in the data rather than only in the log.

## Pricing

**Model: pay per result.** <!-- REQUIRED. The rental pricing model is retired in Oct 2026;
never ship a new actor on it. Pay-per-event only where one run does variable work. -->

**Price: $X.XXX per result.**

**Pricing rationale (REPLACE ME — keep this reasoning in the repo even if you trim it from
the public README):**
- Observed compute cost per result at the tested page size: `$____` (measure it — a
  mis-priced actor nets $0 after platform compute).
- Top-20 store comparables cluster at **$0.002–$0.005/result**; that band is a race to the
  bottom. Price *above* it only with a defensible reason (field depth, enrichment,
  freshness SLA) stated on this page. Price *at* it only if the niche is a volume niche.
- Gross margin target after Apify's 80/20 split and compute: **>=70%**.
- Free tier: <N> results, so the store's "Try for free" button converts.

## Reliability

This actor is monitored automatically. When the target site changes its markup, an
automated repair loop detects the failure signature, patches the extraction layer, and
re-verifies against stored page fixtures before redeploying. Extraction logic is isolated
from crawl orchestration precisely so those repairs are small and safe.

If you hit a broken run: open an issue on the actor and include the run ID. Runs that
return zero records are not billed as successful results.

## Legal and fair use

Scrapes only publicly accessible pages; no login walls, no personal data beyond what the
source publishes publicly. Respect the target's terms and your own jurisdiction's rules —
you are the data controller for anything you collect. <REPLACE with the target-specific
ToS note produced by the niche-selection stage.>

## Related actors

- [<Related actor 1>](https://apify.com/<user>/<slug>) — <one line>
- [<Related actor 2>](https://apify.com/<user>/<slug>) — <one line>

<!-- Cross-linking is not decoration: the documented 98-actor case saw cross-discovery
"kick in hard" in months 5-6. Every actor links to at least two siblings. -->
