---
seoTitle: "Careers Page Job Scraper - Export Job Postings to CSV/JSON"
seoDescription: "Scrape job postings with salary, location and department from any self-hosted careers page. No login. Pay per result. JSON, CSV, Excel or REST API output."
title: "Careers Page Job Scraper"
description: "Extract job postings with salary, location and department from self-hosted careers pages."
categories: ["JOBS"]
keywords: ["job scraper", "careers page scraper", "job postings api", "salary data scraper"]
---

# Careers Page Job Scraper

Extract **job postings** from **self-hosted careers pages** as JSON, CSV, or Excel — or
call it as a REST API from your own code. No account on the target site.

Returns **9 fields per posting**, including the published salary range that most job-feed
scrapers drop on the floor.

> **Status: reference actor.** This is the factory's proving ground for the local harness
> and the auto-repair loop; it is not yet published to Apify Store. Its fixtures live in
> `/factory/harness/fixtures/job-board-scraper/`.

## What you can do with it

**1. Feed a niche job board with fresh postings**
Point it at the careers pages you already curate and get a normalized feed on a schedule.
Beats maintaining one parser per company, which is where most small boards die.

**2. Build a salary benchmark dataset**
The `salaryMin` / `salaryMax` fields come from the page's embedded JSON, so you get the
posted band rather than a scraped-and-regexed guess. Run weekly, append, and you have a
longitudinal comp dataset nobody is selling at this price.

**3. Source leads for recruiting outreach**
Companies hiring for a role are companies with budget. Filter by `department` and
`location`, push to Google Sheets or a webhook via Apify integrations, and work the list.

## Quick start

1. Click **Try for free**.
2. Paste one or more careers-page URLs into **Start URLs**.
3. Set **Max results** — you are billed per result, so this is your budget dial.
4. Run, then download from the **Storage** tab or hit the run's dataset API endpoint.

Available to AI agents through the Apify MCP server — an agent can call this as a tool
with no glue code.

## Input

| Field | Type | Default | Notes |
|---|---|---|---|
| `startUrls` | array | — | Required. Careers/listing pages to scrape. |
| `maxResults` | integer | 100 | Hard stop; controls cost. |
| `maxRequestsPerCrawl` | integer | derived | Advanced ceiling on pages fetched. |
| `includeStats` | boolean | true | Appends one run-summary record. |
| `proxyConfiguration` | object | Apify Proxy | Use residential for protected targets. |

## Output

Generated from the extractor's `SCHEMA` export — these must never drift apart.

| Field | Type | Description |
|---|---|---|
| `jobId` | string | Requisition id from the source page |
| `title` | string | Job title |
| `company` | string | Hiring company |
| `location` | string | Primary work location |
| `department` | string | Team / department |
| `url` | string | Absolute URL of the posting |
| `salaryMin` | number | Published salary floor |
| `salaryMax` | number | Published salary ceiling |
| `employmentType` | string | Full-time / Contract / ... |

```json
{
  "jobId": "j-1001",
  "title": "Senior Data Engineer",
  "company": "Northwind Logistics",
  "location": "Chicago, IL",
  "department": "Engineering",
  "url": "https://careers.northwind.example/careers/j-1001-senior-data-engineer",
  "salaryMin": 150000,
  "salaryMax": 195000,
  "employmentType": "Full-time"
}
```

Pages that fail produce a structured `"#error": true` record with a failure signature
(`SELECTOR_MISS`, `SCHEMA_DRIFT`, `HTTP_BLOCK`, ...) instead of silently returning nothing.

## Pricing

**Model: pay per result.** (The rental model is retired in Oct 2026 — never ship on it.)

**Price: $0.005 per result.**

**Pricing rationale**
- Cheerio-only actor, no browser: measured compute per result must be re-measured on the
  first real target before publishing. Placeholder budget: `$____` per 1,000 results.
- Top-20 comparables cluster at $0.002–$0.005/result. We sit at the top of that band and
  justify it on field depth: the salary band and department fields are the differentiator,
  and they come from the embedded JSON rather than a fragile text regex.
- Gross-margin target after the 80/20 split and compute: >=70%.
- Free tier: 25 results, enough for "Try for free" to convert without giving away a
  usable dataset.

## Reliability

Monitored automatically. Every run emits a stats record; when a target changes its markup
the failure signature is detected, the extraction layer is patched by the repair loop, and
the patch is verified against stored HTML fixtures before redeploy. Crawl orchestration is
never touched by a repair, which is why repairs are safe to run unattended.

## Legal and fair use

Scrapes only publicly accessible careers pages. Job postings are public business
information, but you remain the data controller for anything you store. Check each
target's terms; the factory's niche-selection stage records a per-target ToS note before
an actor ships.

## Related actors

- *(cross-links added at publish time — every actor links to at least two siblings, because
  cross-discovery is the documented growth mechanism on the store)*
