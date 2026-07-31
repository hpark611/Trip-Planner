#!/usr/bin/env node
/**
 * bench.js — measures the repair loop's unattended fix rate over a generated corpus.
 *
 * This is the instrument the Phase 1 gate is read off (PLAN.md §5: "auto-repair loop proven
 * on induced breakages, gate >=70% unattended fix rate"). It is deliberately separate from
 * the loop itself so the number cannot be produced by the thing being measured.
 *
 * USAGE
 *   node breakage-gen/mutate.js --actor job-board-scraper --count 50 --seed 7 --include-detection
 *   node repair/bench.js --actor job-board-scraper
 *   node repair/bench.js --actor job-board-scraper --fixtures <dir> --patcher heuristic --json
 *
 * WHAT COUNTS
 *   fix_rate = repaired / (cases that actually broke and are selector-repairable)
 * Cases that did not break (NOISE_CLASS variants) are reported separately as
 * `unbroken` — they measure false-positive resistance, not fix rate, and inflating the
 * denominator with them would flatter the number.
 *
 * Detection-class cases (BLOCK_PAGE, EMPTY_STATE_PAGE) are scored on whether the harness
 * classified them correctly, and MUST NOT be sent to a patcher.
 */

import { join, resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runHarness, listCases, FACTORY_ROOT } from '../harness/run-local.js';
import { REPAIRABLE_SIGNATURES } from '../harness/lib/classify.js';
import { repair } from './repair-loop.js';

export async function bench(options) {
  const started = Date.now();
  const slug = options.slug;
  const factoryRoot = options.factoryRoot || FACTORY_ROOT;
  const fixturesDir = options.fixturesDir || join(factoryRoot, 'harness', 'fixtures', '.generated', slug);
  const patchers = options.patchers || ['heuristic'];

  const cases = listCases(fixturesDir).filter((name) => name !== (options.goodCase || 'healthy'));
  const rows = [];

  for (const caseName of cases) {
    const detect = await runHarness({ slug, factoryRoot, fixturesDir, caseName });
    const caseResult = detect.cases[0];

    const isDetectionCase = caseResult.detail.expectation.kind === 'signature';
    if (isDetectionCase) {
      // Must be classified correctly and must never reach a patcher.
      rows.push({
        case: caseName,
        outcome: caseResult.pass ? 'correctly-classified' : 'misclassified',
        signature: caseResult.failure_signature,
        expected_signature: caseResult.detail.expectation.failure_signature,
        attempts: 0,
        duration_ms: detect.duration_ms,
      });
      continue;
    }
    if (caseResult.pass) {
      rows.push({ case: caseName, outcome: 'unbroken', signature: null, attempts: 0, duration_ms: detect.duration_ms });
      continue;
    }
    if (!REPAIRABLE_SIGNATURES.includes(caseResult.failure_signature)) {
      rows.push({
        case: caseName,
        outcome: 'nonrepairable-signature',
        signature: caseResult.failure_signature,
        attempts: 0,
        duration_ms: detect.duration_ms,
      });
      continue;
    }

    const outcome = await repair({
      slug, factoryRoot, fixturesDir, caseName, patchers,
      maxAttempts: options.maxAttempts || 2,
      apply: false,
      provenance: options.provenance === true,
    });
    rows.push({
      case: caseName,
      outcome: outcome.repaired ? 'repaired' : 'unrepaired',
      signature: outcome.signature,
      attempts: outcome.attempts,
      patcher: outcome.patcher,
      duration_ms: outcome.duration_ms,
      unresolved: outcome.diagnosis_unresolved || [],
    });
  }

  const broken = rows.filter((r) => r.outcome === 'repaired' || r.outcome === 'unrepaired');
  const repaired = rows.filter((r) => r.outcome === 'repaired');
  const detection = rows.filter((r) => r.outcome === 'correctly-classified' || r.outcome === 'misclassified');
  const correctlyClassified = rows.filter((r) => r.outcome === 'correctly-classified');
  const fixRate = broken.length ? repaired.length / broken.length : null;

  return {
    actor_slug: slug,
    fixtures: fixturesDir,
    patchers,
    cases: rows.length,
    broken: broken.length,
    repaired: repaired.length,
    unrepaired: broken.length - repaired.length,
    unbroken: rows.filter((r) => r.outcome === 'unbroken').length,
    detection_cases: detection.length,
    correctly_classified: correctlyClassified.length,
    misclassified: detection.length - correctlyClassified.length,
    nonrepairable_signature: rows.filter((r) => r.outcome === 'nonrepairable-signature').length,
    fix_rate: fixRate === null ? null : Number(fixRate.toFixed(3)),
    classification_accuracy: detection.length ? Number((correctlyClassified.length / detection.length).toFixed(3)) : null,
    gate: { threshold: 0.7, passes: fixRate !== null && fixRate >= 0.7 },
    mean_repair_ms: broken.length ? Math.round(broken.reduce((s, r) => s + r.duration_ms, 0) / broken.length) : null,
    rows,
    duration_ms: Date.now() - started,
  };
}

const USAGE = `
bench.js — unattended fix-rate measurement

  --actor <slug>       required
  --fixtures <dir>     corpus directory (default harness/fixtures/.generated/<slug>)
  --patcher <a,b>      patcher chain (default: heuristic)
  --max-attempts <n>   attempts per patcher (default 2)
  --provenance         log every bench repair to the provenance log (off by default)
  --json
`;

function parseArgs(argv) {
  const args = { json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === '--actor') args.slug = argv[++i];
    else if (t === '--fixtures') { const v = argv[++i]; args.fixturesDir = isAbsolute(v) ? v : resolve(process.cwd(), v); }
    else if (t === '--patcher') args.patchers = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (t === '--max-attempts') args.maxAttempts = Number(argv[++i]);
    else if (t === '--provenance') args.provenance = true;
    else if (t === '--json') args.json = true;
    else if (t === '--help' || t === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${t}`);
  }
  return args;
}

async function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (err) {
    process.stderr.write(`${err.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.help || !args.slug) { process.stdout.write(USAGE); process.exit(args.help ? 0 : 2); }

  const result = await bench(args);
  if (args.json) {
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } else {
    for (const row of result.rows) {
      process.stdout.write(`  ${row.case.padEnd(12)} ${row.outcome.padEnd(30)} ${row.signature || '-'} `
        + `${row.attempts ? `attempts=${row.attempts}` : ''} ${row.duration_ms}ms\n`);
    }
    process.stdout.write('\n');
    process.stdout.write(`cases=${result.cases} broken=${result.broken} repaired=${result.repaired} `
      + `unrepaired=${result.unrepaired} unbroken=${result.unbroken} `
      + `detection=${result.detection_cases} (correct ${result.correctly_classified}) `
      + `nonrepairable=${result.nonrepairable_signature}\n`);
    process.stdout.write(`FIX RATE ${result.fix_rate === null ? 'n/a' : `${(result.fix_rate * 100).toFixed(1)}%`} `
      + `(gate >=70%: ${result.gate.passes ? 'PASS' : 'FAIL'})  `
      + `classification=${result.classification_accuracy === null ? 'n/a' : `${(result.classification_accuracy * 100).toFixed(1)}%`}  `
      + `mean_repair=${result.mean_repair_ms}ms  total=${result.duration_ms}ms\n`);
  }
  process.exit(result.gate.passes ? 0 : 1);
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  await main();
}
