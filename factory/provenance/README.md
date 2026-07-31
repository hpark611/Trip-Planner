# Provenance log

One append-only JSONL file per actor: `logs/<actor_slug>.jsonl`. Every design, build, test,
repair, publish and monitor action an agent takes against an actor writes one line.

## Why this exists

**1. Policy compliance is trending toward "show your work."**
Every marketplace we surveyed in `/research/04` has moved in the same direction within the
last 18 months: Etsy deleted its templated-design exception and made AI disclosure
mandatory; Apple's June 2026 rewrite of guideline 4.3(b) explicitly authorizes removing
"low-effort AI-generated" apps; Spotify/DistroKid treat mass upload volume as the detection
signal itself; Steam requires AI disclosure. Apify is currently the outlier — **no
AI-content policy at all** — and that is exactly why we log now. A factory publishing
dozens of actors is, from a platform's perspective, indistinguishable from a spam operation
unless it can produce a per-artifact creation record on demand. The cost of keeping this
log is a few hundred bytes per action; the cost of not having it, the day a policy lands
retroactively, is the whole portfolio.

**2. It is our own debugging substrate.**
When an actor regresses, the first question is "what changed and who changed it." The log
answers that without a `git blame` archaeology session across agent sessions, and it spans
things git does not see: which model produced a patch, which prompt, which iteration of a
repair loop, and whether that iteration verified.

**3. It is how we measure the repair loop against its Phase 1 gate.**
`summarize()` computes `repair_success_rate` straight from the log. The ≥70% unattended
fix-rate gate in `/factory/repair/README.md` is evaluated from these records, not from
anyone's recollection.

**4. It is the audit trail for a payout dispute.**
Marketplace payouts get held for review. Being able to produce a dated, structured record
of how each artifact was created — rather than a shrug — is the difference between a
resolved ticket and a frozen balance.

## Entry shape

```json
{
  "ts": "2026-07-31T18:59:01.123Z",
  "actor_slug": "job-board-scraper",
  "phase": "repair",
  "prompt_summary": "SELECTOR_MISS on mutated-v1; heuristic remap from last-known-good",
  "files_touched": ["actors/job-board-scraper/src/extractors/jobs.js"],
  "model": "heuristic",
  "iteration_n": 1,
  "seq": 4,
  "outcome": { "repaired": true, "attempts": 1, "duration_ms": 62 }
}
```

`phase` is one of `design | build | test | repair | publish | monitor`. Any extra keys are
preserved verbatim — the repair loop attaches `outcome`, the publish step attaches the
store metadata it submitted.

## Rules

1. **Append only.** Never rewrite or delete a line. A wrong entry is corrected by appending
   a new one, not by editing history.
2. **Log the attempt, not just the success.** Failed repairs are the more valuable half of
   the dataset — they are what tells us which breakage classes the heuristic patcher cannot
   reach and therefore where the LLM patcher earns its token cost.
3. **`prompt_summary` is one line and human-readable.** It is read by a human under time
   pressure during an incident. Full prompts, when needed, go in an extra key.
4. **`files_touched` is repo-relative**, so entries stay valid across checkouts.
5. **`model` names the actual producer**: a model id, `heuristic` for the deterministic
   patcher, or `human` for founder edits.

## Usage

```bash
# library
node -e "import('./provenance.js').then(m => m.logEntry({
  actor_slug: 'job-board-scraper', phase: 'build',
  prompt_summary: 'scaffolded from template', model: 'claude-opus-5', iteration_n: 1 }))"

# CLI
node provenance/provenance.js log --actor job-board-scraper --phase build \
     --summary "scaffolded from template" --files src/main.js --model claude-opus-5 --iteration 1
node provenance/provenance.js show    --actor job-board-scraper --limit 20
node provenance/provenance.js summary --actor job-board-scraper
node provenance/provenance.js actors
```

`logs/` is committed. The log is the record; a record that only exists on one machine is
not a record.
