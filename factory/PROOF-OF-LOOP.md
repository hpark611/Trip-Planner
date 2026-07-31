# Proof of loop — real transcript

**Date:** 2026-07-31 · **Environment:** `/home/user/Trip-Planner/factory`, Node v22.22.2,
no `node_modules`, outbound egress blocked at the proxy (see
[`NETWORK-PROBE.md`](./NETWORK-PROBE.md)).

Everything below is **captured output from actual commands**, not a description of what the
code would do. Reproduce it with:

```bash
cd factory && bash <the commands in each section, in order>
```

**Headline:** the loop passes end to end. The harness passes on the healthy fixture, fails
on the induced breakage with the correct signature, and the deterministic repair loop fixes
that breakage on the first attempt and is independently verified. The Phase 1 gate is
**not** claimed as met — see [Honest reading](#honest-reading-of-the-numbers) at the bottom.

---

## 0. Environment — zero dependencies, nothing installed

```
$ node --version
v22.22.2

$ ls node_modules 2>&1 | head -1
ls: cannot access 'node_modules': No such file or directory

$ node -e "console.log('factory dependencies:', JSON.stringify(require('./package.json').dependencies))"
factory dependencies: {}

$ md5sum actors/job-board-scraper/src/extractors/jobs.js
d9f7f8b76699ea37ccc340acf3b665a4  actors/job-board-scraper/src/extractors/jobs.js
```

That checksum is taken again at the end to prove a dry-run repair changes nothing.

---

## 1. Harness — full fixture suite (expect FAIL on the induced breakage)

```
$ node harness/run-local.js --actor job-board-scraper
actor:     job-board-scraper
extractor: /home/user/Trip-Planner/factory/actors/job-board-scraper/src/extractors/jobs.js
fixtures:  /home/user/Trip-Planner/factory/harness/fixtures/job-board-scraper

[PASS] blocked
        extracted_count=0  schema_valid=true  failure_signature=HTTP_BLOCK
        expected: signature HTTP_BLOCK
        reason:   http-status:403
[PASS] empty-state
        extracted_count=0  schema_valid=true  failure_signature=EMPTY_RESULT
        expected: signature EMPTY_RESULT
        reason:   selector:.no-results
[PASS] healthy
        extracted_count=5  schema_valid=true  failure_signature=null
        expected: ground-truth items
        reason:   ok
[FAIL] mutated-v1
        extracted_count=0  schema_valid=true  failure_signature=SELECTOR_MISS
        expected: ground-truth items
        reason:   item selector ".job-card" matched 0 nodes
        diff:     5 mismatches across 1 field(s) [*]; record count off by -5

RESULT FAIL  cases=4  failing=[mutated-v1]  extracted_count=5  failure_signature=SELECTOR_MISS  duration_ms=15
[exit 1]
```

Four of the five signatures are exercised here. `mutated-v1` is *supposed* to fail — it is
the standing induced breakage.

## 2. Harness — healthy fixture (expect PASS)

```
$ node harness/run-local.js --actor job-board-scraper --case healthy

[PASS] healthy
        extracted_count=5  schema_valid=true  failure_signature=null
        expected: ground-truth items
        reason:   ok

RESULT PASS  cases=1  failing=[]  extracted_count=5  failure_signature=null  duration_ms=7
[exit 0]
```

The machine-readable form (`--json`, abridged here — full output in the transcript) shows
all nine fields resolved with zero misses and the embedded JSON joined cleanly:

```json
{ "pass": true, "extracted_count": 5, "schema_valid": true, "failure_signature": null,
  "cases": [{ "detail": {
    "itemNodesFound": 5, "itemSelector": ".job-card",
    "fieldMisses": { "jobId": 0, "title": 0, "company": 0, "location": 0,
                     "department": 0, "url": 0, "salaryMin": 0, "salaryMax": 0,
                     "employmentType": 0 },
    "schemaErrors": [],
    "comparison": { "match": true, "summary": "5/5 records match ground truth" },
    "embedded": { "at": "script#__JOB_DATA__", "scriptFound": true, "parsed": true,
                  "arrayPath": "jobs", "arrayFound": true, "recordCount": 5, "joined": 5 }
  }}] }
```

## 3. Harness — mutated fixture, machine-readable (expect SELECTOR_MISS)

```
$ node harness/run-local.js --actor job-board-scraper --case mutated-v1 --json
{
  "pass": false,
  "extracted_count": 0,
  "schema_valid": true,
  "failure_signature": "SELECTOR_MISS",
  "failing_cases": ["mutated-v1"],
  "cases": [{
    "case": "mutated-v1", "pass": false,
    "failure_signature": "SELECTOR_MISS",
    "reason": "item selector \".job-card\" matched 0 nodes",
    "detail": {
      "itemNodesFound": 0, "itemSelector": ".job-card",
      "comparison": { "match": false, "summary": "5 mismatches across 1 field(s) [*]; record count off by -5" },
      "embedded": { "at": "script#__JOB_DATA__", "scriptFound": false, "parsed": false,
                    "arrayPath": "jobs", "arrayFound": false, "recordCount": 0, "joined": 0 }
    }
  }],
  "duration_ms": 7
}
[exit 1]
```
*(record-level mismatch detail elided for length; it lists all five expected records against
`actual: null`.)*

Note `schema_valid: true` alongside a failure — zero records vacuously satisfy the schema.
That is exactly why the signature, not schema validity, is the routing key.

## 4. `PARSE_ERROR` — a bad patch fails loudly instead of looking like a site change

Simulating an LLM emitting a selector outside the supported subset:

```
$ sed 's|"item": ".job-card"|"item": ".job-card:nth-child(2)"|' \
    actors/job-board-scraper/src/extractors/jobs.js > .../.bad-extractor-demo.js

$ node harness/run-local.js --actor job-board-scraper --case healthy \
    --extractor actors/job-board-scraper/src/extractors/.bad-extractor-demo.js

[FAIL] healthy
        extracted_count=0  schema_valid=true  failure_signature=PARSE_ERROR
        expected: ground-truth items
        reason:   engine error at item-selector: minidom: unsupported selector syntax ":" in ".job-card:nth-child(2)". Supported: type, .class, #id, [attr], [attr=v], [attr^=v], [attr$=v], [attr*=v], descendant and ">" combinators. No pseudo-classes or functional notation.

RESULT FAIL  cases=1  failing=[healthy]  extracted_count=0  failure_signature=PARSE_ERROR  duration_ms=6
[exit 1]
```

**This test found a real bug during the build.** The first version of the selector parser
swallowed `:nth-child(2)` into the class name and reported `SELECTOR_MISS` — a bad patch
would have been indistinguishable from an upstream markup change. `lib/minidom.js` now
rejects unsupported syntax explicitly so the repair loop can reject its own bad candidates.

## 5. Repair loop — heuristic patcher on the induced breakage

```
$ node repair/repair-loop.js --actor job-board-scraper --case mutated-v1 --patcher heuristic
actor:     job-board-scraper
case:      mutated-v1
signature: SELECTOR_MISS

  [detect] case "mutated-v1" failed with SELECTOR_MISS
  [diagnose] dom delta: 9 classes gone, 11 new, 74 rename candidate(s); 4 item-container candidate(s); 0 unresolved
        ~ class rename candidate: .job-list -> .postings-wrap (x1, conf 0.9)
        ~ class rename candidate: .job-list -> .postings-list (x1, conf 0.9)
        ~ class rename candidate: .job-meta -> .posting-card (x5, conf 0.82)
        ~ class rename candidate: .job-meta -> .posting-meta (x5, conf 0.82)
        ~ class rename candidate: .job-company -> .txt (x5, conf 0.82)
        ~ class rename candidate: .job-company -> .posting-org (x5, conf 0.82)
        ~ class rename candidate: .job-company -> .posting-place (x5, conf 0.82)
        ~ class rename candidate: .job-company -> .posting-team (x5, conf 0.82)
        ~ attr rename candidate: data-job-id -> data-posting-id (x5, conf 0.75)
        ~ item container candidate: ".posting-card" (shared-class, conf 0.95)
        ~ item container candidate: "div.posting-card" (tag+class, conf 0.9)
        ~ item container candidate: "[data-posting-id]" (shared-attribute, conf 0.75)
        ~ item container candidate: "div[data-posting-id]" (tag+attribute, conf 0.75)
  [patch] heuristic attempt 1: patched=true confidence=0.95
        - item container -> ".posting-card" (shared-class, conf 0.95)
        - embedded JSON -> script#__POSTINGS__ @ "postings" join req_id (array at "postings" (5 records) joins on "req_id"; mapped 3/3 fields by value)
        - trial 1: EXACT match on all 5 records
  [verify] wrote candidate beside the extractor and re-ran the harness against it
  [verify] verification on "mutated-v1": pass=true extracted_count=5 schema_valid=true failure_signature=null
  [apply] dry run — verified patch left in the work directory; re-run with --apply to write it
  [verify] full-suite regression check: pass=false failing=[healthy] (see note in repair-loop.js: the superseded fixture is expected to fail until it is re-captured)
  [report] archived verified candidate at repair/.work/job-board-scraper/verified-heuristic.js

RESULT repaired=true applied=false attempts=1 signature=SELECTOR_MISS patcher=heuristic duration_ms=31
[exit 0]
```

Note the class-rename candidates are **noisy** (74 of them, several wrong — `.job-company`
is paired with `.txt`, `.posting-place` and `.posting-team` because they all occur 5×).
Frequency pairing alone would be unusable. The loop does not rely on it: it is diagnostic
colour for humans. The actual repair comes from value-matching the known-good records onto
the new DOM, which is unambiguous and self-verifying.

The `healthy` regression is expected and explained in §7 below.

## 6. The patch — diff of the `FACTORY:CONFIG` block

```
$ diff <(sed -n '/FACTORY:CONFIG-START/,/FACTORY:CONFIG-END/p' actors/job-board-scraper/src/extractors/jobs.js) \
       <(sed -n '/FACTORY:CONFIG-START/,/FACTORY:CONFIG-END/p' repair/.work/job-board-scraper/verified-heuristic.js)
27c27
<   "item": ".job-card",
---
>   "item": ".posting-card",
31c31
<       "attr": "data-job-id",
---
>       "attr": "data-posting-id",
35c35
<       "at": ".job-title",
---
>       "at": ".posting-headline",
40c40
<       "at": ".job-company",
---
>       "at": ".posting-org",
45,47c45,46
<       "at": ".job-location",
<       "text": true,
<       "required": false
---
>       "at": ".posting-place",
>       "text": true
50,52c49,50
<       "at": ".job-department",
<       "text": true,
<       "required": false
---
>       "at": ".posting-team",
>       "text": true
55c53
<       "at": "a.job-link",
---
>       "at": ".posting-cta",
61,62c59,60
<     "at": "script#__JOB_DATA__",
<     "arrayPath": "jobs",
---
>     "at": "script#__POSTINGS__",
>     "arrayPath": "postings",
65c63
<       "jsonKey": "id"
---
>       "jsonKey": "req_id"
68,70c66,68
<       "salaryMin": "salary_min",
<       "salaryMax": "salary_max",
<       "employmentType": "employment_type"
---
>       "salaryMin": "salaryMin",
>       "salaryMax": "salaryMax",
>       "employmentType": "employmentType"
```

**Every mutation was recovered:** the item container (class rename + `article`→`div` tag
swap + inserted wrapper), the renamed `data-*` id attribute, all four descendant field
selectors (including a title whose text is now wrapped in an inner `<span>`), the renamed
`<script>` id, the moved JSON array path, the renamed join key, and all three renamed JSON
field keys. **The diff is confined entirely to the config block** — no other line of the
file changed, which `validatePatch()` enforces structurally.

## 7. Independent verification — the harness, out of process, against the patched file

```
$ node harness/run-local.js --actor job-board-scraper --case mutated-v1 \
    --extractor actors/job-board-scraper/src/extractors/.verify-demo.js

[PASS] mutated-v1
        extracted_count=5  schema_valid=true  failure_signature=null
        expected: ground-truth items
        reason:   ok

RESULT PASS  cases=1  failing=[]  extracted_count=5  failure_signature=null  duration_ms=8
[exit 0]
```

The patched extractor reproduces the last-known-good records **exactly** from the mutated
markup — same five records, same nine fields, same values, same order.

**About the `healthy` regression in §5:** after this repair the extractor targets the *new*
markup, so the *old* markup no longer parses. That is correct behaviour, not a bug. In
production a repair is accompanied by re-capturing the fixture — the new markup becomes the
new last-known-good and the old capture is archived — after which the full suite is clean.
Here both markups are kept side by side permanently as a test corpus.

## 8. Non-repairable signatures never reach a patcher

```
$ node repair/repair-loop.js --actor job-board-scraper --case blocked --patcher heuristic
  [detect] case "blocked" passes — nothing to repair

RESULT repaired=true applied=false attempts=0 signature=null patcher=none duration_ms=4
[exit 0]
```

The anti-bot fixture is classified `HTTP_BLOCK`, which the harness counts as a *pass*
(correct classification), so the loop stops at detect. No diagnosis, no patcher, no tokens.
This is the false-positive guard: a loop that "repairs" selectors against a captcha page is
worse than one that does nothing.

## 9. LLM patcher — the escalation path, with no model invoked

```
$ node repair/repair-loop.js --actor job-board-scraper --case mutated-v1 --patcher llm
  [patch] llm attempt 1: patched=false confidence=0
        - llm-patcher is a Phase 0 stub — no model was invoked.
        - would run: claude -p --model claude-opus-5 --output-format json --allowed-tools  --max-turns 1 --system-prompt-file repair/prompts/patcher.system.md (payload on stdin, 32460 bytes)
        - enable by implementing invoke() in this file; that is a reviewed code change, not a flag.
  [patch] llm escalating

RESULT repaired=false applied=false attempts=1 signature=SELECTOR_MISS patcher=none duration_ms=22
[exit 0]
```

The stub runs the *whole* loop — detect, diagnose, patch-attempt, report — and declines at
the patch step, so the escalation path is exercised rather than assumed. It reports the
exact command and payload size it would have sent. Note `--allowed-tools ""`: the
production tier gets no tools at all.

## 10. Breakage generator

```
$ node breakage-gen/mutate.js --actor job-board-scraper --count 40 --seed 7 --include-detection
generated 40 variant(s) into /home/user/Trip-Planner/factory/harness/fixtures/.generated/job-board-scraper
discarded for ground-truth value loss: 0
  gen-0001  [detect]  BLOCK_PAGE
  gen-0003  [repair]  CONTAINER_FLATTEN + TEXT_CHROME + ATTR_RENAME
  gen-0005  [repair]  WRAPPER_INSERT + CONTAINER_FLATTEN + ATTR_RENAME
  gen-0008  [repair]  NOISE_CLASS + TAG_SWAP + JSON_PATH_MOVE
  gen-0014  [repair]  WRAPPER_INSERT + TAG_SWAP + CLASS_RENAME + JSON_PATH_MOVE
  gen-0017  [repair]  ATTR_RENAME + JSON_KEY_RENAME + TAG_SWAP + WRAPPER_INSERT
  gen-0028  [repair]  TEXT_CHROME + JSON_KEY_RENAME + JSON_PATH_MOVE + CLASS_RENAME
  ... 40 total, mixed single- and multi-op variants
[exit 0]
```

`discarded for ground-truth value loss: 0` is the invariant holding: no variant changed the
data, only the markup.

## 11–12. Fix-rate bench

Uniform corpus (all repair-class operations, plus detection cases):

```
$ node repair/bench.js --actor job-board-scraper --patcher heuristic
cases=40 broken=21 repaired=21 unrepaired=0 unbroken=7 detection=12 (correct 12) nonrepairable=0
FIX RATE 100.0% (gate >=70%: PASS)  classification=100.0%  mean_repair=22ms  total=526ms
[exit 0]
```

Stress corpus — 60 variants, up to 6 operations each, restricted to operations that
actually break a class-anchored extractor:

```
$ node breakage-gen/mutate.js --actor job-board-scraper --count 60 --seed 99 --max-ops 6 \
    --ops CLASS_RENAME,ATTR_RENAME,ID_RENAME,JSON_KEY_RENAME,JSON_PATH_MOVE,WRAPPER_INSERT \
    --out harness/fixtures/.generated/stress
generated 60 variant(s); discarded for ground-truth value loss: 2

$ node repair/bench.js --actor job-board-scraper --fixtures harness/fixtures/.generated/stress --patcher heuristic
cases=60 broken=56 repaired=56 unrepaired=0 unbroken=4 detection=0 (correct 0) nonrepairable=0
FIX RATE 100.0% (gate >=70%: PASS)  classification=n/a  mean_repair=27ms  total=1595ms
[exit 0]
```

Multi-seed sweep (5 seeds × 30 variants, mixed operations, detection included):

```
seed   3: broken=18 repaired=18 fix_rate=1  classification=6/6   unbroken=6
seed  17: broken=19 repaired=19 fix_rate=1  classification=6/6   unbroken=5
seed  42: broken=17 repaired=17 fix_rate=1  classification=10/10 unbroken=3
seed 101: broken=13 repaired=13 fix_rate=1  classification=13/13 unbroken=4
seed 777: broken=17 repaired=17 fix_rate=1  classification=9/9   unbroken=4
AGGREGATE: broken=84 repaired=84 -> 100.0%
```

## 13. Provenance

```
$ node provenance/provenance.js show --actor job-board-scraper
{"ts":"2026-07-31T19:30:00.936Z","actor_slug":"job-board-scraper","phase":"repair","prompt_summary":"SELECTOR_MISS on fixture \"mutated-v1\"; heuristic patcher produced a verified fix","files_touched":["actors/job-board-scraper/src/extractors/jobs.js","actors/job-board-scraper/src/extractors/.repair-candidate-1-heuristic.js"],"model":"heuristic","iteration_n":1,"seq":1,"outcome":{"repaired":true,"applied":false,"attempts":1,"signature":"SELECTOR_MISS","duration_ms":31}}
{"ts":"2026-07-31T19:30:01.140Z","actor_slug":"job-board-scraper","phase":"repair","prompt_summary":"SELECTOR_MISS on fixture \"mutated-v1\"; no patcher produced no verified fix","files_touched":["actors/job-board-scraper/src/extractors/jobs.js"],"model":"llm","iteration_n":1,"seq":2,"outcome":{"repaired":false,"applied":false,"attempts":1,"signature":"SELECTOR_MISS","duration_ms":22}}
{"ts":"2026-07-31T19:30:03.780Z","actor_slug":"job-board-scraper","phase":"build","prompt_summary":"scaffolded reference actor from template; extractor + fixtures authored","files_touched":["actors/job-board-scraper/src/extractors/jobs.js","harness/fixtures/job-board-scraper/healthy/page.html"],"model":"claude-opus-5","iteration_n":1,"seq":3}

$ node provenance/provenance.js summary --actor job-board-scraper
{
  "actor_slug": "job-board-scraper",
  "entries": 3,
  "by_phase": { "repair": 2, "build": 1 },
  "by_model": { "heuristic": 1, "llm": 1, "claude-opus-5": 1 },
  "repair_attempts": 2,
  "repair_success_rate": 0.5
}
```

The **failed** LLM-stub attempt is logged alongside the successful heuristic one — that is
the design (the failures are the dataset that shows where tokens are needed), and it is why
`repair_success_rate` reads 0.5 here rather than 1.0.

## 14. The actor tree is unchanged

```
$ md5sum actors/job-board-scraper/src/extractors/jobs.js
d9f7f8b76699ea37ccc340acf3b665a4  actors/job-board-scraper/src/extractors/jobs.js

$ find actors -type f | sort
actors/job-board-scraper/.actor/Dockerfile
actors/job-board-scraper/.actor/actor.json
actors/job-board-scraper/.actor/dataset_schema.json
actors/job-board-scraper/.actor/input_schema.json
actors/job-board-scraper/README.md
actors/job-board-scraper/factory.json
actors/job-board-scraper/package.json
actors/job-board-scraper/src/extractors/jobs.js
actors/job-board-scraper/src/lib/dom.js
actors/job-board-scraper/src/lib/extract-engine.js
actors/job-board-scraper/src/main.js
```

Identical to the checksum in §0. A dry-run repair leaves no scratch files and modifies
nothing; the verified candidate lives only in the git-ignored work directory.

---

## Honest reading of the numbers

**What this proves**

- The pipeline is wired correctly end to end: detect → diagnose → patch → verify → report,
  with verification performed by the real harness against a real written file.
- The signature classifier distinguishes all five conditions, in the right order, including
  the two false-positive traps (`HTTP_BLOCK` and `EMPTY_RESULT` both look like
  `SELECTOR_MISS` if you check them in the wrong order).
- The deterministic patcher genuinely repairs a compound breakage — nine simultaneous
  mutations across markup and embedded JSON — with no model call, in ~30ms.
- Patches are structurally confined to the config block, and nothing reaches an actor
  without both `--apply` and a passing verification.

**What this does NOT prove — and the Phase 1 gate is therefore NOT met**

- The corpus is **synthetic**: generated by our own mutator, from **one** hand-authored
  fixture, using mutation classes **we chose**. 100% against it means the loop handles the
  breakages we could imagine. Real sites will do things this generator cannot produce.
- One page shape, one actor. No pagination changes, no JS-rendered content, no login walls,
  no A/B-tested markup, no partial outages, no data that legitimately changed.
- The LLM tier is a stub, so the escalation path has been exercised but never *tested* — we
  have no evidence about what the model tier fixes that the heuristic cannot.
- `unbroken` counts are high under uniform sampling (7/40 here, and higher in some seeds).
  Class-anchored selectors are genuinely resilient to cosmetic churn, which is good news,
  but it means a uniformly-sampled corpus is an easier test than it looks.

Per `repair/README.md`, the gate is met only when the fix rate holds at **≥70% on captured
real-world breakages across several distinct targets**. Everything above is a smoke test
that the machine works — a necessary condition, not the gate.

**Bugs this exercise actually caught** (all fixed, all re-verified above):

1. Unsupported selector syntax was silently swallowed into a class name, reporting
   `SELECTOR_MISS` where `PARSE_ERROR` was correct — meaning a bad patch would have been
   indistinguishable from a site change. (§4)
2. Item-container inference by containment alone failed when a wrapper was inserted around
   only *some* records, leaving the inferred roots heterogeneous. Fixed by adding an
   independent anchor-partition search.
3. Field candidates were derived against the containment roots while the patcher used the
   merged best item selector, producing phantom "no candidate located" misses.
4. Field location at a single DOM depth failed for the same heterogeneous-wrapper reason;
   fixed by searching both the shallowest and deepest value-carrying node.
5. The breakage generator corrupted embedded JSON by wrapping `<script>` bodies in a
   `<span>`, manufacturing a fake unrepairable case.

Items 2–4 were found *by the bench*, which is the argument for keeping the generator and the
bench as first-class components rather than throwaway scripts.
