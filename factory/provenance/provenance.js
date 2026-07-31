#!/usr/bin/env node
/**
 * provenance.js — append-only, structured creation record for every artifact the factory
 * ships. One JSONL file per actor at /factory/provenance/logs/<actor_slug>.jsonl.
 *
 * See README.md in this directory for why this is load-bearing rather than bookkeeping.
 *
 * ENTRY SHAPE (extra keys are preserved verbatim)
 * {
 *   "ts":             "2026-07-31T18:59:01.123Z",  ISO-8601 UTC
 *   "actor_slug":     "job-board-scraper",
 *   "phase":          "design" | "build" | "test" | "repair" | "publish" | "monitor",
 *   "prompt_summary": "one line: what was asked for / what was attempted",
 *   "files_touched":  ["src/extractors/jobs.js"],   repo-relative paths
 *   "model":          "claude-opus-5" | "heuristic" | "human",
 *   "iteration_n":    1,
 *   "seq":            17,                            monotonic per actor
 *   "outcome":        optional free-form object
 * }
 *
 * USAGE (library)
 *   import { logEntry } from '../provenance/provenance.js';
 *   logEntry({ actor_slug, phase: 'repair', prompt_summary, files_touched, model, iteration_n });
 *
 * USAGE (CLI)
 *   node provenance/provenance.js log --actor job-board-scraper --phase build \
 *        --summary "scaffolded from template" --files src/main.js,src/extractors/jobs.js \
 *        --model claude-opus-5 --iteration 1
 *   node provenance/provenance.js show    --actor job-board-scraper [--limit 20]
 *   node provenance/provenance.js summary --actor job-board-scraper
 */

import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_LOGS_DIR = join(HERE, 'logs');
export const PHASES = Object.freeze(['design', 'build', 'test', 'repair', 'publish', 'monitor']);

function slugSafe(slug) {
  const clean = String(slug || '').trim();
  if (!/^[a-z0-9][a-z0-9._-]*$/i.test(clean)) {
    throw new Error(`provenance: unsafe actor_slug ${JSON.stringify(slug)}`);
  }
  return clean;
}

export function logPathFor(slug, logsDir = DEFAULT_LOGS_DIR) {
  return join(logsDir, `${slugSafe(slug)}.jsonl`);
}

/**
 * Append one entry. Returns the normalized entry that was written.
 * Never throws for a missing directory; it creates it. Throws on a malformed entry,
 * because a silently-dropped provenance record is worse than a crash.
 */
export function logEntry(entry, { logsDir = DEFAULT_LOGS_DIR } = {}) {
  if (!entry || typeof entry !== 'object') throw new Error('provenance: entry must be an object');
  const slug = slugSafe(entry.actor_slug);
  if (!PHASES.includes(entry.phase)) {
    throw new Error(`provenance: phase must be one of ${PHASES.join('|')} (got ${entry.phase})`);
  }
  if (!entry.prompt_summary || typeof entry.prompt_summary !== 'string') {
    throw new Error('provenance: prompt_summary (string) is required');
  }

  if (!existsSync(logsDir)) mkdirSync(logsDir, { recursive: true });
  const path = logPathFor(slug, logsDir);

  const { actor_slug: _a, phase: _p, prompt_summary: _s, files_touched: _f, model: _m, iteration_n: _i, ...extra } = entry;

  const normalized = {
    ts: entry.ts || new Date().toISOString(),
    actor_slug: slug,
    phase: entry.phase,
    prompt_summary: entry.prompt_summary,
    files_touched: normalizeFiles(entry.files_touched),
    model: entry.model || 'unknown',
    iteration_n: Number.isFinite(entry.iteration_n) ? entry.iteration_n : 0,
    seq: nextSeq(path),
    ...extra,
  };

  appendFileSync(path, `${JSON.stringify(normalized)}\n`, 'utf8');
  return normalized;
}

function normalizeFiles(files) {
  if (!files) return [];
  const list = Array.isArray(files) ? files : String(files).split(',');
  return list.map((f) => String(f).trim()).filter(Boolean);
}

function nextSeq(path) {
  if (!existsSync(path)) return 1;
  let count = 0;
  for (const line of readFileSync(path, 'utf8').split('\n')) if (line.trim()) count += 1;
  return count + 1;
}

/** Read all entries for an actor. Malformed lines are surfaced, not swallowed. */
export function readEntries(slug, { logsDir = DEFAULT_LOGS_DIR } = {}) {
  const path = logPathFor(slug, logsDir);
  if (!existsSync(path)) return [];
  const out = [];
  for (const [i, line] of readFileSync(path, 'utf8').split('\n').entries()) {
    if (!line.trim()) continue;
    try { out.push(JSON.parse(line)); } catch (err) {
      out.push({ _malformed: true, _line: i + 1, _raw: line, _error: err.message });
    }
  }
  return out;
}

export function listActors({ logsDir = DEFAULT_LOGS_DIR } = {}) {
  if (!existsSync(logsDir)) return [];
  return readdirSync(logsDir).filter((f) => f.endsWith('.jsonl')).map((f) => f.replace(/\.jsonl$/, '')).sort();
}

/** Aggregate view used by the monitor and by publish-time audit answers. */
export function summarize(slug, options = {}) {
  const entries = readEntries(slug, options);
  const byPhase = {};
  const models = {};
  const files = {};
  let repairs = 0;
  let repairsSucceeded = 0;
  for (const e of entries) {
    if (e._malformed) continue;
    byPhase[e.phase] = (byPhase[e.phase] || 0) + 1;
    models[e.model] = (models[e.model] || 0) + 1;
    for (const f of e.files_touched || []) files[f] = (files[f] || 0) + 1;
    if (e.phase === 'repair' && e.outcome) {
      repairs += 1;
      if (e.outcome.repaired) repairsSucceeded += 1;
    }
  }
  return {
    actor_slug: slug,
    entries: entries.length,
    first: entries[0] ? entries[0].ts : null,
    last: entries.length ? entries[entries.length - 1].ts : null,
    by_phase: byPhase,
    by_model: models,
    files_touched: files,
    repair_attempts: repairs,
    repair_success_rate: repairs ? Number((repairsSucceeded / repairs).toFixed(3)) : null,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE = `
provenance.js — append-only creation record

  log     --actor <slug> --phase <${PHASES.join('|')}> --summary <text>
          [--files a.js,b.js] [--model <id>] [--iteration <n>]
  show    --actor <slug> [--limit <n>]
  summary --actor <slug>
  actors
`;

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === '--actor') args.actor = argv[++i];
    else if (t === '--phase') args.phase = argv[++i];
    else if (t === '--summary') args.summary = argv[++i];
    else if (t === '--files') args.files = argv[++i];
    else if (t === '--model') args.model = argv[++i];
    else if (t === '--iteration') args.iteration = Number(argv[++i]);
    else if (t === '--limit') args.limit = Number(argv[++i]);
    else args._.push(t);
  }
  return args;
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const command = args._[0];

  if (command === 'log') {
    const written = logEntry({
      actor_slug: args.actor,
      phase: args.phase,
      prompt_summary: args.summary,
      files_touched: args.files,
      model: args.model,
      iteration_n: args.iteration,
    });
    process.stdout.write(`${JSON.stringify(written)}\n`);
    return;
  }
  if (command === 'show') {
    const entries = readEntries(args.actor);
    const slice = args.limit ? entries.slice(-args.limit) : entries;
    for (const e of slice) process.stdout.write(`${JSON.stringify(e)}\n`);
    return;
  }
  if (command === 'summary') {
    process.stdout.write(`${JSON.stringify(summarize(args.actor), null, 2)}\n`);
    return;
  }
  if (command === 'actors') {
    for (const slug of listActors()) process.stdout.write(`${slug}\n`);
    return;
  }
  process.stdout.write(USAGE);
  process.exit(command ? 2 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
