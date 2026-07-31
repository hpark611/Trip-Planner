# Workflows — the company's clock

Scheduled sessions are the architecture, not a convenience. The best-documented failure of
long-running agents is coherence decay over a continuous horizon — uncorrelated with context
size (research/03 §1). A session that boots cold from disk, does bounded work, writes back
and exits **structurally cannot melt down over 6,000 turns, because it never has 6,000
turns.** The cron boundary is the primary defence.

Two rules apply to every workflow here:

1. **Propose, don't push.** Every LLM workflow ends in a pull request against `main`. None
   of them push to `main`, and none of them merge. Branch protection on `main` should
   enforce this rather than trusting the YAML.
2. **Every session books its cost.** The `session_cost.py` step runs with `if: always()`,
   so a crashed session still records what it burned. A missing cost row is a defect the
   Supervisor reports.

## Everything is `workflow_dispatch`-only right now

Each file has its `schedule:` block **commented out** with the marker
`enable after founder review`. Nothing fires on its own until a human uncomments it. An
unreviewed cron that can open PRs and burn tokens is a spend and reputation surface before
the founder has even signed off on PLAN v3 (§7).

### Enable procedure

1. Complete the Phase 0 signups so the adapters have something to read
   (`config/allowlist.yml` statuses flip from `pending_signup` to `approved`).
2. Add repository secrets: `ANTHROPIC_API_KEY`, then `APIFY_TOKEN`, `RAPIDAPI_KEY`,
   `STRIPE_READONLY_KEY` as those accounts exist. **Stripe must be a read-only key** — any
   Stripe write is a money movement and is human-only.
3. Protect `main`: require a pull request, disallow force-push, and do not grant
   `GITHUB_TOKEN` merge rights.
4. Run each workflow once manually (`Actions → Run workflow`) and read the resulting PR.
   Merge nothing you have not read.
5. **Enable in order, one per week**, watching cost and PR quality between each:
   `metrics-ingest` → `analyst-daily` → `supervisor-weekly` → `builder-daily` →
   `market-health-monthly`. Ingest first, because every other role reads what it writes;
   Builder last, because it is the only role that changes units.
6. Uncomment the `schedule:` block, delete the `enable after founder review` marker, and
   record the change in `state/DECISIONS.md`.

To disable in a hurry: re-comment the schedule, or use `Actions → Disable workflow`. Because
agents only propose, an unmerged PR backlog is the worst case of a runaway — annoying, not
destructive.

## The roster

| Workflow | Cadence (UTC) | Role | Autonomy | Writes |
|---|---|---|---|---|
| `metrics-ingest.yml` | daily 02:00 | Metrics ingest (plain code) | full — deterministic | `metrics.db` artifact |
| `analyst-daily.yml` | daily 06:00 | Analyst | **read-only on the business** | PR: `reports/daily-*.md` |
| `builder-daily.yml` | daily 08:00 | Builder | drafts only; publish gated by caps | PR: units, `DECISIONS.md` |
| `supervisor-weekly.yml` | weekly Fri 09:00 | Supervisor | flags only; cannot override caps | PR: `reports/weekly-*.md` |
| `market-health-monthly.yml` | monthly 1st 03:00 | Market-health monitor (plain code) | full — deterministic | PR: snapshot + report; issue if tripped |

Ordering within the day is deliberate: ingest lands the facts, the Analyst grades them four
hours later, and the Builder starts two hours after that from a report **it did not write**.
The agent that grades work never produced it (research/03 §a).

**Not yet scheduled: Growth (weekly Mon) and Monetization (weekly Wed).** Per PLAN §4 they
activate on a trigger, not on day one — Growth at 3+ live units, Monetization at first
revenue. Adding a workflow before its trigger fires would have those agents reacting to
noise, which is a slow-motion meltdown loop. Copy `builder-daily.yml` as the template when
the trigger fires, and record the activation in `state/DECISIONS.md`.

## The `claude -p` invocation pattern

Every LLM step follows the same shape:

```bash
claude -p "<self-contained task spec>" \
  --permission-mode dontAsk \
  --allowedTools "Read,Grep,Glob,Bash(sqlite3:*),Write(reports/**)"
```

- `--permission-mode dontAsk` — nothing is interactive on a runner; the session must never
  block waiting for a human who is not there.
- `--allowedTools` is **default-deny and role-shaped**. It is the real enforcement layer.
  The Analyst gets no `Edit` and no `Write` outside `reports/**`, so it structurally cannot
  improve the thing it is grading. No role gets a tool that can write to `config/`.
- The prompt is a **self-contained task spec**: it names the files to boot from and forbids
  relying on memory of previous runs. Workers get clean windows, never inherited context.
- Anything not on the allowlist simply fails. That is the design — an agent that cannot do
  a thing is better than an agent that is asked not to.

## Where the database lives

`data/*.db` is gitignored, so state moves between runs as a build artifact named
`factory-db`: `metrics-ingest` restores the previous artifact, updates it, and re-uploads
it; the other workflows restore it read-only. `init_db.py` is idempotent, so a missing or
first-ever artifact self-heals into an empty-but-valid database.

This is deliberately the cheapest thing that works for Phase 0, and it has a known
weakness: a 90-day retention window and no point-in-time recovery. **Before Phase 2 revenue,
replace it with a durable store** (litestream to object storage, a hosted SQLite/Postgres,
or a committed CSV export of `metrics_daily`). Track that as its own decision entry.
