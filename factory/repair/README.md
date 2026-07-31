# The auto-repair loop

**This is the moat, not a nice-to-have** (PLAN.md §1). Production is already commoditized —
the Apify catalog grew ~6.75x in nine months while the payout pool grew ~1.7x, and revenue
per listed actor fell from ~$81 to ~$20/month. Everyone got a factory this year. The axes
competitors cannot cheaply copy are maintenance-under-breakage at near-zero marginal cost,
fragmentation coverage, and distribution mechanics. Report 04 puts it bluntly: the kill risk
for an actor portfolio is the maintenance treadmill, and the thing to prototype first is
whether an agent can auto-detect and auto-repair a broken actor from a failed-run signature.
*"Three reliable Actors out-earn ten unmaintained ones."*

## The five stages

```
  detect            diagnose             patch              verify            report
    │                  │                   │                  │                 │
 run harness      diff broken vs      pluggable         re-run harness    provenance +
 -> signature     last-known-good     patcher chain     on the written    {repaired,
                  -> candidates       -> new CONFIG     candidate file     attempts,
                                                                           signature,
                                                                           duration}
```

```bash
node repair/repair-loop.js --actor job-board-scraper                      # infer the broken case
node repair/repair-loop.js --actor job-board-scraper --case mutated-v1
node repair/repair-loop.js --actor job-board-scraper --patcher heuristic --json
node repair/repair-loop.js --actor job-board-scraper --apply              # write the verified fix
node repair/bench.js       --actor job-board-scraper                      # measure the fix rate
```

Exit `0` repaired (or nothing to repair), `1` not repaired, `2` loop error.

### 1. detect
Runs the harness. If no case fails with a **repairable** signature (`SELECTOR_MISS`,
`SCHEMA_DRIFT`), the loop stops. `HTTP_BLOCK` needs proxies and sessions; `EMPTY_RESULT`
needs nothing at all. Sending those to a patcher burns tokens and risks a confidently wrong
patch fitted to a captcha page.

### 2. diagnose — `diagnose.js`
Diffs the broken page against the last-known-good page and emits a structured, patcher-
agnostic diagnosis: class/attribute/id frequency deltas, rename candidates paired by
occurrence count, item-container candidates, per-field selector candidates, embedded-JSON
candidates, and an explicit `unresolved` list.

**The key insight: we do not have to infer intent from markup.** We have the last-known-good
*output*. Those exact values still exist on the broken page under different names, so the
diagnosis is a value-matching problem, not a semantic one. That is why a deterministic
patcher can fix the common cases at all.

Two independent searches locate the record containers, and both are needed:
- *containment* — the lowest ancestor holding exactly one known value while its parent holds
  more than one. Immune to inserted wrappers.
- *anchor partition* — any class/tag/attribute whose match set contains exactly one known
  record each. Survives the case where only *some* records gained a wrapper (featured or
  sponsored rows), which leaves the containment roots heterogeneous. This was a measured
  failure mode of containment alone on the generated corpus, not a hypothetical.

### 3. patch — `patcher.js` + `patchers/*`
Pluggable. A patcher takes a `PatchRequest` and returns a `PatchResult`; it does not decide
whether to run, does not verify itself, and does not write to disk.

**`patchers/heuristic-patcher.js` — deterministic, zero-token, zero-network.**
Rebuilds `CONFIG` from the diagnosis and runs a bounded greedy search over candidate
combinations, trial-running each in-process and comparing to ground truth. Reports success
only on an **exact** match. It exists even though production will use an LLM because
(a) every case it fixes is a case we never pay tokens for, (b) it is the LLM's control
group — without a deterministic baseline we cannot tell whether the model adds value or
only cost, and (c) it is reproducible from the provenance log.

**`patchers/llm-patcher.js` — Phase 0 stub, documents the exact contract.**
It makes no call. It specifies the `claude -p` invocation, the stdin payload, the required
JSON response, the constraints sent to the model, and the cost/escalation policy. Read the
file header; the two load-bearing details are `--allowed-tools ""` (an unattended repair
agent with filesystem access is an unattended incident generator) and the fact that the
model returns a **CONFIG object, not a file** — the loop reconstructs the file itself.

### The guardrail that makes unattended repair acceptable
A patch may only change the `FACTORY:CONFIG` block, and `rewriteConfigBlock()` enforces it
structurally: everything outside the markers is copied byte-for-byte and `validatePatch()`
re-reads both versions to confirm it. A patch therefore cannot introduce an import, an I/O
call or new control flow. The worst case of a bad patch is "the extractor still fails",
which verification catches — never "quietly wrong forever".

### 4. verify
The candidate is written to a real file beside the extractor (so its relative import of the
vendored engine still resolves) and the **real harness is re-run against it**. A patcher
never grades its own homework. The loop then runs a full-suite regression check.

### 5. report
Appends a `repair` entry to `/factory/provenance/logs/<slug>.jsonl` with the outcome
(`{repaired, applied, attempts, signature, duration_ms}`) and returns the same object.
Failed attempts are logged too — they are the dataset that tells us where LLM tokens are
actually needed.

**Nothing is written to the actor unless `--apply` is passed AND verification passed.**
By default the verified candidate is archived to `repair/.work/<slug>/verified-<patcher>.js`
for inspection and all scratch files are removed, leaving the actor tree untouched.

## The Phase 1 gate

> **Gate: ≥70% unattended fix rate on induced breakages** (PLAN.md §5, Phase 1)
> Until it passes, the actor portfolio is capped at ~15 actors. If it fails, PLAN.md §5's
> kill criterion fires: cap at 15 and reweight to Surface 2/3.

**Definitions — deliberately strict, because a soft gate is worthless:**

- **Unattended** — no human in the loop from detection to verified patch. A repair needing
  a human hint does not count, even if a human would have taken ten seconds.
- **Fixed** — the patched extractor reproduces the last-known-good records **exactly** on
  the broken fixture, verified out-of-process by the harness. Not "schema-valid", not
  "close". Exact.
- **Denominator** — only cases that *actually broke* and carry a repairable signature.
  Variants that did not break anything (`NOISE_CLASS`) are reported separately as
  `unbroken`; folding them into the denominator would flatter the number.
- **Detection-class cases** (`BLOCK_PAGE`, `EMPTY_STATE_PAGE`) are scored on classification
  accuracy and **must never reach a patcher**. False-positive resistance matters as much as
  fix rate: a loop that "repairs" a captcha page is worse than one that does nothing.
- **Measurement** — `repair/bench.js`, which is separate from the loop so the number is not
  produced by the thing being measured. `provenance summary` gives the same rate from the
  live log once real breakages start arriving.

### Current status — honest reading

`bench.js` reports **100%** on every synthetic corpus generated so far (see
`/factory/PROOF-OF-LOOP.md`). **That does not mean the gate is met.** The corpus is
generated by our own mutator, from a single hand-authored fixture, using mutation classes
we chose. It proves the loop is *wired correctly end to end* and that the deterministic tier
handles the mutation classes we can currently imagine. It proves nothing about real sites.

The gate is met when the fix rate holds at ≥70% on **captured real-world breakages** across
**several distinct targets**. Everything before that is a smoke test.

### How the induced-breakage suite grows

1. **Now — synthetic, one fixture.** `breakage-gen/mutate.js` with a fixed seed. Cheap,
   reproducible, catches wiring regressions. Run it in CI on every change to the loop.
2. **Phase 1 — real captures, many targets.** Every actor ships with a `healthy` fixture
   captured from its real target. Each new actor adds a real page shape to the corpus, so
   the suite grows automatically with the portfolio rather than as a separate project.
3. **Phase 1+ — real breakages, archived.** When a live actor breaks, the failing page is
   captured and added as a permanent fixture *before* the repair is applied, and the old
   `healthy` fixture is archived rather than deleted. Real breakages are the only fully
   trustworthy test data, and this is how we accumulate them without extra work.
4. **Continuously — mutation classes learned from failures.** Every real breakage that the
   mutator could not have produced becomes a new entry in the taxonomy
   (`/factory/breakage-gen/README.md`). The generator's realism is bounded by what we have
   actually seen break; the archive is what raises that bound.
5. **Escalation data.** Every heuristic failure logged with `escalate: true` is a candidate
   for the LLM tier. When that set stops shrinking with heuristic improvements, the LLM
   patcher's value is measurable rather than assumed — and the token cost is attributable
   per actor against the PLAN.md §5 spend kill criterion.

**Tripwire.** If the fix rate on real captures sits below 70% after two rounds of patcher
work, the honest conclusion is that maintenance does not automate at our cost basis, and the
Apify surface should be capped per PLAN.md §5 rather than scaled.

## What the deterministic tier cannot do

Recorded here so the escalation path is designed rather than discovered:

- **The values themselves changed** — new listings, reformatted numbers, changed units.
  Value matching has nothing to anchor on. Surfaces as "could not locate known value".
- **A field split or merged** (one `location` becomes `city` + `state`).
- **Records moved behind an XHR endpoint or infinite scroll** — the data is no longer in
  the HTML at all. This is an orchestration change, not an extraction change, and it is
  correctly *out of scope* for any patcher: repairs patch extractors, never orchestration.
- **The page now requires interaction or login.**

All of these produce a clean escalation signal instead of a silently wrong patch, which is
the property that matters most.
