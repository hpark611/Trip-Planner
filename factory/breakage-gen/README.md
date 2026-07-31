# Breakage generator

Takes a healthy fixture and emits N mutated variants of it. This is how the repair loop gets
tested at a scale where its fix rate is a *measurement* rather than an anecdote — the Phase 1
gate (≥70% unattended fix rate) is meaningless against two hand-written fixtures.

```bash
node breakage-gen/mutate.js --actor job-board-scraper --count 40 --seed 7
node breakage-gen/mutate.js --actor job-board-scraper --count 25 --seed 11 --ops CLASS_RENAME,ATTR_RENAME
node breakage-gen/mutate.js --actor job-board-scraper --count 40 --seed 7 --include-detection
node breakage-gen/mutate.js --taxonomy            # machine-readable taxonomy

node repair/bench.js --actor job-board-scraper    # then measure
```

Output (default `harness/fixtures/.generated/<slug>/`, git-ignored — regenerate from the seed):

```
healthy/                 copy of the source fixture, so the repair loop has a last-known-good
gen-0001/page.html       mutated markup
gen-0001/expected.json   ground truth (items, or an expected signature)
gen-0001/meta.json       url/status carried over from the source
gen-0001/mutations.json  which operations were applied — for failure attribution
corpus.json              the manifest: seed, ops, per-variant summary
```

## The invariant

**A mutation changes only the MARKUP, never the DATA.** Every ground-truth value from the
healthy fixture must still be present in the mutated page, or the variant is discarded and
regenerated (`preservesValues()`; the discard count is reported). This is what makes the
whole thing work: the healthy fixture's `expected.json` stays valid ground truth for every
variant, so "did the repair actually work" has an exact, automatic answer instead of a
human judgement call.

Generation is seeded and deterministic — the same `--seed` reproduces the same corpus, so a
regression in the repair loop is reproducible from a provenance entry.

## Mutation taxonomy

**Repair class** — these must be *fixed*, and they are what the fix-rate gate measures.

| Op | Simulates | Exercises |
|---|---|---|
| `CLASS_RENAME` | CSS refactor / design-system migration. By far the most common real breakage. | Value-matched selector re-derivation from shared classes |
| `ATTR_RENAME` | A `data-*` attribute renamed by a framework upgrade (`data-job-id` → `data-posting-id`). Only `data-*` attributes are touched — renaming `href` would change meaning, not naming. | Self-attribute value matching on the item container |
| `TAG_SWAP` | Semantic markup cleanup (`article`→`div`, `h2`→`h3`). | Preference for class-only selectors over tag-qualified ones |
| `WRAPPER_INSERT` | A new layout/grid wrapper around the list — or around *individual* records, which is the nastier case. | Item-root inference by anchor containment, and the anchor-partition fallback when only some records are wrapped |
| `CONTAINER_FLATTEN` | Removal of a nesting level during markup simplification. | The same inference in the opposite direction |
| `TEXT_CHROME` | A value re-wrapped in an inner `<span>`, or padded with whitespace/`&nbsp;`. Never applied to `<script>`/`<style>` — that would corrupt the embedded JSON and produce a fake "unrepairable" case. | Normalized-text matching; shallowest-node selector preference |
| `ID_RENAME` | An inline data script renamed (`#__JOB_DATA__` → `#__POSTINGS__`). | Embedded-JSON re-location by scanning every script tag |
| `JSON_KEY_RENAME` | API serializer switched `snake_case` to `camelCase`. | JSON key re-mapping by value intersection across records |
| `JSON_PATH_MOVE` | The record array renamed or nested deeper inside the embedded payload. | Recursive object-array discovery and join-key re-derivation |
| `NOISE_CLASS` | Utility/atomic CSS classes added with no structural change. | **False-positive resistance** — nothing should break and no repair should trigger |

**Detection class** — these must be *classified*, never patched.

| Op | Simulates | Exercises |
|---|---|---|
| `BLOCK_PAGE` | Anti-bot interstitial served instead of content. | `HTTP_BLOCK` classification ahead of `SELECTOR_MISS`; must not reach a patcher |
| `EMPTY_STATE_PAGE` | A legitimate zero-result query. | `EMPTY_RESULT` classification; must not reach a patcher |

Detection variants are capped at ~15% of a corpus. They measure classification, not fix
rate, and over-representing them would dilute the gate.

Each variant applies 1..`--max-ops` randomly sampled repair-class operations, so realistic
compound breakages (a redesign renames classes *and* swaps tags *and* moves the JSON) are
generated, not just single-op toys.

## How to read the numbers

`bench.js` splits its rows into four buckets and only two of them are the gate:

- `repaired` / `unrepaired` — the denominator. This is the fix rate.
- `unbroken` — the mutation did not break extraction. Expect a large share of these under
  uniform sampling; class-anchored selectors are genuinely resilient to cosmetic churn.
  That is a real finding, not a measurement error, but it does not belong in the gate.
- `correctly-classified` / `misclassified` — detection accuracy, reported separately.

To stress the fix rate specifically, restrict the operation set:

```bash
node breakage-gen/mutate.js --actor job-board-scraper --count 25 --seed 11 \
  --ops CLASS_RENAME,ATTR_RENAME,ID_RENAME,JSON_KEY_RENAME,JSON_PATH_MOVE,WRAPPER_INSERT
```

## Limits — read before trusting a number from this tool

The generator can only produce breakages **we already know how to describe**. A 100% fix
rate against it means the loop handles the mutation classes we imagined, from one
hand-authored fixture. It says nothing about real sites, which is why
`/factory/repair/README.md` defines the Phase 1 gate against *captured real-world*
breakages and treats synthetic results as a smoke test. Every real breakage that this
generator could not have produced should become a new taxonomy entry.
