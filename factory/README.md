# The Factory

Phase 0 tooling for the agent-operated data-tools business described in
[`/PLAN.md`](../PLAN.md) (v3). Beachhead: publishing Actors — containerized scrapers and
data tools — to Apify Store.

**Everything here runs offline.** No network, no Docker, no Apify account, no
`node_modules`. `/factory` itself has **zero dependencies**; only the actors under
`/factory/actors` have any (`apify`, `crawlee`, `cheerio`), and those are installed inside
the actor container, never by the tooling. Outbound egress from this environment is blocked
at the proxy — see [`NETWORK-PROBE.md`](./NETWORK-PROBE.md) — but the offline-first design
predates that finding and would be right regardless: *a repair loop that needs the live
internet to verify a fix cannot run unattended at 3am, which is exactly when sites change.*

## Why this shape

PLAN.md §1 is the design constraint. Production is already commoditized — the Apify catalog
grew ~6.75x in nine months while the payout pool grew ~1.7x, revenue per listed actor fell
~$81 → ~$20/month, ~99% of actors get near-zero users. Everyone got a factory this year.
Build speed is table stakes. What competitors cannot cheaply copy is
**maintenance-under-breakage at near-zero marginal cost**, fragmentation coverage, and
distribution mechanics.

So the factory optimizes for three things, in this order:

1. **Repairability.** Extraction is isolated from orchestration, and target knowledge is
   isolated inside a JSON-serializable config block. A repair rewrites a JSON blob, not
   imperative crawl code — verifiable mechanically and safe to run unattended.
2. **Offline verification.** Fixtures, not live sites. Deterministic, instant, free.
3. **Distribution discipline.** Store SEO and use-case-led READMEs are treated as revenue
   surfaces with checklists, because per report 06 that is what separates the top 20 from
   the 99%.

## Layout

```
factory/
  README.md              this file
  NETWORK-PROBE.md       outbound reachability from this environment + implications
  PROOF-OF-LOOP.md       real transcript of the loop running end to end
  package.json           zero dependencies, on purpose

  lib/                   shared, dependency-free
    minidom.js           forgiving HTML parser + CSS-selector subset engine
    dom-adapter.js       THE interface every extractor programs against

  template/              canonical Apify Actor template (copy to create an actor)
    .actor/              actor.json · input_schema.json · dataset_schema.json · Dockerfile
    src/main.js          orchestration: Apify SDK v3 + Crawlee. Never patched by repair.
    src/extractors/      extraction: config block + SCHEMA. The only file repairs touch.
    src/lib/             extract-engine.js (vendored, zero-dep) · dom.js (cheerio adapter)
    factory.json         manifest the tooling reads
    README.md            store-listing template with the SEO fields that matter

  actors/
    job-board-scraper/   reference actor built from the template; the proving ground

  harness/               offline fixture harness — run-local.js, lib/classify.js, fixtures/
  repair/                the auto-repair loop — repair-loop.js, diagnose.js, patcher.js,
                         patchers/{heuristic,llm}-patcher.js, prompts/, bench.js
  breakage-gen/          mutate.js — induced-breakage corpus generator
  provenance/            append-only JSONL creation record per actor
```

**Where actors live.** `/factory/actors/<slug>` holds reference and in-development actors —
the proving ground for this tooling. Published units live at the repo root `/actors/<slug>`
(see the root README's layout table). The tooling identifies an actor by its `factory.json`
manifest and searches both locations, so nothing has to move when an actor ships.

Each subdirectory has its own README with the detail; this file is the map.

## The pipeline

```
 niche          build          local test        provenance        publish        monitor
selection   ->  (scaffold)  ->  (harness)    ->    log        ->   checklist  ->    +
   |               |               |                |                 |         auto-repair
 founder-       agent           agent            agent            FOUNDER        agent
 informed                                                          GATE            |
                                                                                   v
                                                              breakage -> detect -> diagnose
                                                              -> patch -> verify -> report
```

### 1. Niche selection
Not automated in Phase 0, and deliberately so — PLAN.md §3 says *40 actors in underserved
niches beat 500 in saturated ones*. The inputs are the store-API earnings distribution
(Diligence #0), keyword long-tail research, and a per-target ToS note. Output: a slug, a
target description, a differentiator sentence, and a pricing hypothesis. If you cannot write
the differentiator sentence truthfully, the niche is wrong.

**Blocked here:** the store-API pull needs egress. See NETWORK-PROBE.md.

### 2. Build
Copy `template/` to `actors/<slug>/`, fill in `.actor/actor.json`, `factory.json`,
`src/extractors/<name>.js` and the README. The template enforces the separation that makes
everything downstream work:

| Concern | Lives in | Touched by repair? |
|---|---|---|
| Crawl orchestration, proxying, paging, retries, error records, run stats | `src/main.js` | **Never** |
| Extraction engine (config interpreter) | `src/lib/extract-engine.js` (vendored, identical across actors) | Never |
| Target knowledge: selectors, attributes, JSON paths | the `FACTORY:CONFIG` block in `src/extractors/*.js` | **Only this** |
| Output contract | `SCHEMA` export in the same file | Never |

An extractor imports **nothing** except the vendored engine — no cheerio, no apify, no
`fs`, no network. That is what lets the harness run it offline and what bounds what an
automated patch can do.

Run stats go into the dataset as a `#runStats` record and failures as `#error` records with
a failure signature. **Breakage has to be machine-detectable from a run's output**, or the
monitor has nothing to trigger on.

### 3. Local test — [`harness/`](./harness/README.md)
```bash
node harness/run-local.js --actor <slug>
```
Runs the extraction module against stored HTML fixtures and emits
`{pass, extracted_count, schema_valid, failure_signature}` plus per-case detail.
Signatures: `PARSE_ERROR`, `HTTP_BLOCK`, `EMPTY_RESULT`, `SELECTOR_MISS`, `SCHEMA_DRIFT` —
and the *order* they are evaluated in is the design, because several co-occur.

### 4. Provenance log — [`provenance/`](./provenance/README.md)
```bash
node provenance/provenance.js log --actor <slug> --phase build --summary "..." --model ...
```
One append-only JSONL file per actor. Every design/build/test/repair/publish/monitor action
writes a line. Rationale in that README: platforms are converging on "show your work"
(Etsy's mandatory AI disclosure, Apple's 4.3(b) rewrite authorizing removal of low-effort
AI-generated apps, Spotify treating upload volume as the spam signal); Apify currently has
*no* AI-content policy, which is exactly why we log now rather than retroactively. It is
also our incident-debugging substrate and the source of the repair loop's measured fix rate.

### 5. Publish checklist — **founder gate**
Nothing publishes itself. Before an actor ships:

- [ ] Harness green on all fixtures, including at least one deliberate breakage case
- [ ] `SCHEMA` export, README output table and `.actor/dataset_schema.json` agree — no drift
- [ ] `seoTitle` ≤60 chars, `seoDescription` 140–160 chars, keyword-led not brand-led
- [ ] README is use-case-led: three *named* use cases before any feature list
- [ ] Pricing is **pay-per-result** (the rental model retires Oct 2026 — never ship on it)
- [ ] Measured compute cost per result recorded; gross margin ≥70% after the 80/20 split
- [ ] Free tier sized so "Try for free" converts without giving away a usable dataset
- [ ] Cross-links to ≥2 sibling actors (cross-discovery is the documented growth mechanism)
- [ ] Per-target ToS note recorded from the niche-selection stage
- [ ] Console SEO fields match the README front-matter
- [ ] Provenance log has a `publish` entry with what was submitted
- [ ] Cross-list plan noted (RapidAPI), MCP exposure confirmed

### 6. Monitor
Runs emit `#runStats` and `#error` records; the monitor reads them, maps signatures to
actions, and opens a repair ticket only for `SELECTOR_MISS` / `SCHEMA_DRIFT`. `HTTP_BLOCK`
routes to proxy/session changes; `EMPTY_RESULT` routes nowhere — it is a healthy site and a
narrow query, and treating it as a breakage is the main false-positive risk at portfolio
scale. PLAN.md §4's market-health monitor (payout pool vs catalog count) lives alongside it.

### 7. Auto-repair — [`repair/`](./repair/README.md)
```bash
node repair/repair-loop.js --actor <slug>          # detect->diagnose->patch->verify->report
node repair/bench.js --actor <slug>                # measure the fix rate
```
Detect via the harness; diagnose by diffing the broken page against the last-known-good
page and value-matching the known-good *output* onto the new markup; patch via a pluggable
chain (deterministic heuristic first, LLM second); verify by re-running the real harness
against the written candidate; report to the provenance log.

Patches are structurally bounded to the `FACTORY:CONFIG` block, so the worst case of a bad
patch is "still broken" — never "quietly wrong forever". Nothing is written to the actor
without `--apply` **and** a passing verification.

**Phase 1 gate: ≥70% unattended fix rate on induced breakages.** Defined precisely, and
honestly caveated, in `repair/README.md`.

## Founder-gated vs local

| Requires the founder's Apify account / credentials | Runs locally, no account, no network |
|---|---|
| Publishing an actor to the store | Scaffolding an actor from the template |
| Setting store SEO fields in the Console | Drafting and reviewing all SEO/README copy |
| Payout setup (PayPal ~$20 / bank ~$100 thresholds, 80/20 split) | Everything about pricing *analysis* |
| Pricing configuration in the Console | Fixture-based extraction testing |
| Running actors on the platform, real compute costs | Full repair loop and fix-rate measurement |
| Pulling `api.apify.com/v2/store` for Diligence #0 and the payout-pool tripwire | Breakage corpus generation |
| RapidAPI cross-listing, Stripe, MCP/x402 registration | Provenance logging and audit answers |

Phase 0 founder signups per PLAN.md §5: **Apify, Stripe, RapidAPI** (optionally
Travelpayouts/Viator for the bench option), ~2h. Everything in this directory is built so
that those two hours are the *only* blocking human step before the first publish.

## Quick start

```bash
cd factory

# 1. run the harness on the reference actor (4 fixtures)
node harness/run-local.js --actor job-board-scraper

# 2. see the induced breakage fail with the right signature
node harness/run-local.js --actor job-board-scraper --case mutated-v1

# 3. repair it
node repair/repair-loop.js --actor job-board-scraper --case mutated-v1 --patcher heuristic

# 4. generate a corpus and measure the fix rate
node breakage-gen/mutate.js --actor job-board-scraper --count 40 --seed 7 --include-detection
node repair/bench.js --actor job-board-scraper

# 5. read the provenance trail
node provenance/provenance.js show --actor job-board-scraper
node provenance/provenance.js summary --actor job-board-scraper
```

A recorded, real transcript of all of this is in [`PROOF-OF-LOOP.md`](./PROOF-OF-LOOP.md).

## Conventions

- **Node ≥18, plain JavaScript, ESM.** No TypeScript, no build step, no bundler.
- **`/factory` tooling has zero dependencies.** If a task seems to need one, it probably
  needs to be smaller.
- **Extractors import nothing but the vendored engine.**
- **`CONFIG` blocks stay strictly JSON-serializable.** The patchers regenerate them
  wholesale; anything JSON cannot round-trip is destroyed.
- **Ground truth is verified by a human once.** Every downstream measurement is anchored to
  it, so a wrong fixture is worse than no fixture.
- **The provenance log is append-only.** Corrections are new lines, never edits.
