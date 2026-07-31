# Local test harness

Runs an actor's **extraction module** against stored HTML fixtures. No network, no Docker,
no Apify platform, no `node_modules`.

```bash
node harness/run-local.js --actor job-board-scraper
node harness/run-local.js --actor job-board-scraper --case mutated-v1
node harness/run-local.js --actor job-board-scraper --json
node harness/run-local.js --actor job-board-scraper --extractor /path/to/candidate.js
node harness/run-local.js --actor job-board-scraper --fixtures harness/fixtures/.generated/job-board-scraper
```

Exit code `0` when every selected case passes, `1` when one fails, `2` on a harness error.

## Why it never loads `src/main.js`

`src/main.js` needs `apify`, `crawlee` and `cheerio`. Extraction needs nothing. Keeping
those two concerns in separate files is what makes a test run cost 20ms instead of a
container build, and it is what bounds an automated repair to a file with no I/O in it.
The harness imports `src/extractors/*.js` directly and supplies its own document adapter
built on `/factory/lib/minidom.js`.

The interface both sides implement is documented in `/factory/lib/dom-adapter.js`:
`selectAll`, `selectOne`, `matches`, `text`, `attr`, `json`. In production the same
extractor gets a Cheerio-backed adapter (`template/src/lib/dom.js`); here it gets a
minidom-backed one. Same file, same output.

## Result shape

```json
{
  "actor_slug": "job-board-scraper",
  "pass": false,
  "extracted_count": 5,
  "schema_valid": true,
  "failure_signature": "SELECTOR_MISS",
  "failing_cases": ["mutated-v1"],
  "cases": [ { "case": "...", "pass": true, "extracted_count": 5,
               "schema_valid": true, "failure_signature": null, "reason": "ok",
               "detail": { ... } } ],
  "duration_ms": 28
}
```

`failure_signature` is the signature of the first failing case. Per-case detail includes
the item selector, the number of item nodes matched, per-field miss counts, schema errors
and the ground-truth diff.

## Failure signatures

Defined and ordered in `lib/classify.js`. **The order is the design** — several conditions
co-occur and the first match wins.

| # | Signature | Meaning | Correct response |
|---|---|---|---|
| 1 | `PARSE_ERROR` | The extractor threw, or the engine hit an internal error (e.g. an unsupported selector). | A code fault, usually a bad patch. Never re-classified; the repair loop uses it to reject its own candidates. |
| 2 | `HTTP_BLOCK` | Anti-bot page, 401/403/429/5xx, or a captcha/challenge marker matched. | Proxies and sessions, **not** selector edits. Must precede `SELECTOR_MISS`, because a block page also matches zero items. |
| 3 | `EMPTY_RESULT` | The page explicitly says "no results", or item nodes matched but produced no records. | Nothing. The site is healthy and the query matched nothing. Must precede `SELECTOR_MISS` or every narrow customer query opens a false repair ticket. |
| 4 | `SELECTOR_MISS` | The item selector matched zero nodes on an otherwise normal page. | The classic upstream-markup breakage. Route to the repair loop. |
| 5 | `SCHEMA_DRIFT` | Records were found but required fields are missing, mistyped, or hold wrong values. | Partial breakage, usually a field-level rename. Route to the repair loop. |

Only `SELECTOR_MISS` and `SCHEMA_DRIFT` are in `REPAIRABLE_SIGNATURES`. The others get a
different remedy, and sending them to a patcher wastes tokens and risks a confidently wrong
"fix" applied to a challenge page.

## Fixtures

```
harness/fixtures/<actor_slug>/<case>/
  page.html       the captured (or mutated) markup
  meta.json       { url, statusCode, scrapedAt }  — optional; drives ctx and HTTP_BLOCK
  expected.json   ground truth
```

`expected.json` declares one of two expectations:

```jsonc
// extraction ground truth
{ "expect": { "kind": "items" }, "items": [ ... ] }

// classification ground truth
{ "expect": { "kind": "signature", "failure_signature": "HTTP_BLOCK" } }
```

`scrapedAt` is pinned in `meta.json` so harness output is deterministic and diffable.

### The shipped cases for `job-board-scraper`

| Case | What it is | Expected |
|---|---|---|
| `healthy` | Last-known-good capture. Five job postings, six DOM fields plus three fields joined from an embedded JSON blob. | 5 items matching ground truth exactly |
| `mutated-v1` | The **same five records** re-rendered with renamed classes, swapped tags, an inserted wrapper, a renamed `data-*` attribute, an inner `<span>` around each title, a renamed script id, a moved JSON array path, a renamed join key and three renamed JSON fields. | Fails today with `SELECTOR_MISS`; a correct repair must reproduce `healthy`'s items exactly |
| `blocked` | Anti-bot interstitial served with status 403. | `HTTP_BLOCK` |
| `empty-state` | Legitimate zero-result page ("No roles match your filters"). | `EMPTY_RESULT` |

`healthy` and `mutated-v1` are kept **side by side permanently**. That is deliberate: in
production a repair is accompanied by re-capturing the fixture (the new markup becomes the
new last-known-good, the old capture is archived), but as a test corpus we want both the
before and after markup available forever.

`harness/fixtures/.generated/` holds seeded corpora from `/factory/breakage-gen` and is
git-ignored — regenerate it from its seed rather than committing it.

## Adding an actor to the harness

1. `factory.json` in the actor root, pointing at the extraction module:
   ```json
   { "slug": "my-actor", "extractor": "src/extractors/main.js", "lastKnownGoodCase": "healthy" }
   ```
2. A fixture directory at `harness/fixtures/<slug>/healthy/` with `page.html`,
   `meta.json` and an `expected.json` containing hand-verified ground truth.
3. At least one deliberate breakage case, or a generated corpus.

Ground truth must be **verified by a human once**. Everything downstream — the repair
loop's correctness criterion, the fix-rate gate, the regression check — is anchored to it.
