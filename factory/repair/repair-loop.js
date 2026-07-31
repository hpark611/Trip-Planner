#!/usr/bin/env node
/**
 * repair-loop.js — detect -> diagnose -> patch -> verify -> report.
 *
 * The make-or-break component. Per PLAN.md §1, build speed is table stakes and
 * maintenance-under-breakage is the moat; per /research/04 the documented kill risk for an
 * actor portfolio is the maintenance treadmill at ~30-50 actors. This loop is the thing
 * that has to work for the Apify beachhead to be worth running at all.
 *
 * DESIGN RULES
 *   - Verification is out-of-process and independent. The loop re-runs the real harness
 *     against the written candidate file. A patcher never grades its own homework.
 *   - Patches are structurally bounded to the FACTORY:CONFIG block (see ../patcher.js), so
 *     the worst case of a bad patch is "still broken", never "quietly wrong forever".
 *   - Nothing is written to the actor unless --apply is passed AND verification passed.
 *   - Every attempt, successful or not, lands in the provenance log. The failures are the
 *     dataset that tells us where to spend LLM tokens.
 *
 * USAGE
 *   node repair/repair-loop.js --actor job-board-scraper
 *   node repair/repair-loop.js --actor job-board-scraper --case mutated-v1 --json
 *   node repair/repair-loop.js --actor job-board-scraper --patcher heuristic --apply
 *   node repair/repair-loop.js --actor job-board-scraper --patcher llm      # stub, escalates
 *
 * EXIT CODES  0 repaired (or nothing to repair) · 1 not repaired · 2 loop error
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runHarness, loadActorManifest, loadExtractor, loadCase, FACTORY_ROOT } from '../harness/run-local.js';
import { REPAIRABLE_SIGNATURES } from '../harness/lib/classify.js';
import { diagnose } from './diagnose.js';
import { selectPatcher, validatePatch, findConfigBlock } from './patcher.js';
import { logEntry } from '../provenance/provenance.js';

const DEFAULT_PATCHER_CHAIN = ['heuristic', 'llm'];

/**
 * @param {object} options
 * @param {string} options.slug
 * @param {string} [options.caseName]      broken fixture case; inferred when omitted
 * @param {string[]} [options.patchers]    ordered patcher chain
 * @param {number} [options.maxAttempts]   attempts per patcher
 * @param {boolean} [options.apply]        write the verified patch back to the actor
 * @param {string} [options.workDir]
 * @returns {Promise<object>} { repaired, attempts, signature, duration_ms, ... }
 */
export async function repair(options) {
  const started = Date.now();
  const factoryRoot = options.factoryRoot || FACTORY_ROOT;
  const slug = options.slug;
  const manifest = loadActorManifest(slug, factoryRoot);
  const fixturesDir = options.fixturesDir || join(factoryRoot, 'harness', 'fixtures', slug);
  const patcherNames = options.patchers || DEFAULT_PATCHER_CHAIN;
  const maxAttempts = options.maxAttempts || 2;
  const workDir = options.workDir || join(factoryRoot, 'repair', '.work', slug);

  const trace = [];
  const record = (stage, message, data) => {
    trace.push({ stage, message, ...(data ? { data } : {}) });
  };

  // ---- 1. DETECT -------------------------------------------------------------------
  const detectRun = await runHarness({ slug, factoryRoot, fixturesDir, caseName: options.caseName });
  const brokenCase = options.caseName
    ? detectRun.cases.find((c) => c.case === options.caseName)
    : detectRun.cases.find((c) => !c.pass && REPAIRABLE_SIGNATURES.includes(c.failure_signature));

  if (!brokenCase || brokenCase.pass) {
    record('detect', options.caseName
      ? `case "${options.caseName}" passes — nothing to repair`
      : 'no failing case with a repairable signature');
    return finish({
      slug, repaired: true, noop: true, attempts: 0, signature: null, started, trace,
      detect: summarizeRun(detectRun),
    });
  }

  const signature = brokenCase.failure_signature;
  record('detect', `case "${brokenCase.case}" failed with ${signature}`, {
    reason: brokenCase.reason, extracted_count: brokenCase.extracted_count,
  });

  if (!REPAIRABLE_SIGNATURES.includes(signature)) {
    record('detect', `${signature} is not selector-repairable — this needs proxies/sessions or a source review, not a patch`);
    return finish({ slug, repaired: false, attempts: 0, signature, started, trace, detect: summarizeRun(detectRun) });
  }

  // ---- 2. DIAGNOSE -----------------------------------------------------------------
  const goodCaseName = manifest.lastKnownGoodCase || 'healthy';
  const goodFixture = loadCase(fixturesDir, goodCaseName);
  const brokenFixture = loadCase(fixturesDir, brokenCase.case);
  const knownGoodItems = goodFixture.expected.items || [];

  const extractorSource = readFileSync(manifest.extractorPath, 'utf8');
  findConfigBlock(extractorSource); // fail fast if the file is not patchable at all
  const extractorModule = await loadExtractor(manifest.extractorPath);

  const ctx = {
    url: brokenFixture.meta.url || null,
    statusCode: brokenFixture.meta.statusCode === undefined ? 200 : brokenFixture.meta.statusCode,
    scrapedAt: brokenFixture.meta.scrapedAt || '1970-01-01T00:00:00.000Z',
  };

  const diagnosis = diagnose({
    slug,
    signature,
    goodHtml: goodFixture.html,
    brokenHtml: brokenFixture.html,
    config: extractorModule.CONFIG,
    knownGoodItems,
    ctx,
  });
  record('diagnose', `dom delta: ${diagnosis.dom_delta.classes_removed.length} classes gone, `
    + `${diagnosis.dom_delta.classes_added.length} new, ${diagnosis.dom_delta.class_rename_candidates.length} rename candidate(s); `
    + `${diagnosis.item_candidates.length} item-container candidate(s); ${diagnosis.unresolved.length} unresolved`, {
    class_rename_candidates: diagnosis.dom_delta.class_rename_candidates.slice(0, 8),
    attr_rename_candidates: diagnosis.dom_delta.attr_rename_candidates.slice(0, 8),
    item_candidates: diagnosis.item_candidates,
    unresolved: diagnosis.unresolved,
  });

  // ---- 3/4. PATCH + VERIFY ----------------------------------------------------------
  if (!existsSync(workDir)) mkdirSync(workDir, { recursive: true });

  let attempts = 0;
  let repaired = false;
  let verified = null;
  let winning = null;
  const scratchFiles = [];

  outer:
  for (const patcherName of patcherNames) {
    const patcher = await selectPatcher(patcherName);
    for (let iteration = 1; iteration <= maxAttempts; iteration += 1) {
      attempts += 1;
      const result = await patcher.patch({
        slug,
        signature,
        diagnosis,
        config: extractorModule.CONFIG,
        extractorPath: manifest.extractorPath,
        extractorSource,
        extractorModule,
        knownGoodItems,
        brokenHtml: brokenFixture.html,
        goodHtml: goodFixture.html,
        ctx,
        iteration,
      });
      record('patch', `${patcherName} attempt ${iteration}: patched=${result.patched} confidence=${result.confidence}`, {
        notes: result.notes,
        ...(result.would_send ? { would_send: result.would_send } : {}),
      });

      if (!result.patched) {
        if (result.escalate) record('patch', `${patcherName} escalating`);
        break; // a deterministic patcher gains nothing from being asked twice
      }

      const gate = validatePatch(extractorSource, result.source, result.config);
      if (!gate.ok) {
        record('verify', `patch rejected by validatePatch: ${gate.problems.join('; ')}`);
        continue;
      }

      // The candidate must sit BESIDE the original extractor: it imports
      // ../lib/extract-engine.js relatively, and module resolution has to keep working.
      // Sibling candidates are removed in the finally block; the winning one is archived
      // into the work directory as an inspectable artifact.
      const candidatePath = join(dirname(manifest.extractorPath), `.repair-candidate-${attempts}-${patcherName}.js`);
      writeFileSync(candidatePath, result.source, 'utf8');
      scratchFiles.push(candidatePath);
      record('verify', `wrote candidate beside the extractor and re-ran the harness against it`);

      const verifyRun = await runHarness({
        slug, factoryRoot, fixturesDir, caseName: brokenCase.case, extractorPath: candidatePath,
      });
      record('verify', `verification on "${brokenCase.case}": pass=${verifyRun.pass} `
        + `extracted_count=${verifyRun.extracted_count} schema_valid=${verifyRun.schema_valid} `
        + `failure_signature=${verifyRun.failure_signature || 'null'}`);

      if (verifyRun.pass) {
        repaired = true;
        verified = verifyRun;
        winning = { patcherName, iteration, result, candidatePath };
        break outer;
      }
      record('verify', 'candidate did not verify — discarding');
    }
  }

  // ---- 5. APPLY (optional) + REPORT --------------------------------------------------
  let applied = false;
  if (repaired && options.apply) {
    const backupPath = `${manifest.extractorPath}.bak`;
    copyFileSync(manifest.extractorPath, backupPath);
    writeFileSync(manifest.extractorPath, winning.result.source, 'utf8');
    applied = true;
    record('apply', `wrote patched extractor (backup at ${relative(factoryRoot, backupPath)})`);
  } else if (repaired) {
    record('apply', 'dry run — verified patch left in the work directory; re-run with --apply to write it');
  }

  // Regression check: the patched extractor against the whole fixture suite.
  // In this reference actor the old and new markup are BOTH kept as permanent test cases,
  // so the previously-healthy fixture is expected to regress after a repair. In production
  // a repair is accompanied by re-capturing the fixture (the new markup becomes the new
  // last-known-good and the old capture is archived), and this check must come back clean.
  let regression = null;
  if (repaired) {
    regression = await runHarness({ slug, factoryRoot, fixturesDir, extractorPath: winning.candidatePath });
    record('verify', `full-suite regression check: pass=${regression.pass} failing=[${regression.failing_cases.join(', ')}]`
      + ' (see note in repair-loop.js: the superseded fixture is expected to fail until it is re-captured)');
  }

  // Archive the verified candidate for inspection, then remove every scratch file from the
  // actor directory. The actor tree must look untouched after a dry run.
  let archivedPath = null;
  if (winning) {
    archivedPath = join(workDir, `verified-${winning.patcherName}.js`);
    copyFileSync(winning.candidatePath, archivedPath);
    record('report', `archived verified candidate at ${relative(factoryRoot, archivedPath)}`);
  }
  for (const file of scratchFiles) { try { rmSync(file, { force: true }); } catch { /* best effort */ } }

  const outcome = finish({
    slug,
    repaired,
    applied,
    attempts,
    signature,
    started,
    trace,
    case: brokenCase.case,
    patcher: winning ? winning.patcherName : null,
    candidate: archivedPath ? relative(factoryRoot, archivedPath) : null,
    detect: summarizeRun(detectRun),
    verify: verified ? summarizeRun(verified) : null,
    regression: regression ? summarizeRun(regression) : null,
    diagnosis_unresolved: diagnosis.unresolved,
  });

  if (options.provenance !== false) {
    logEntry({
      actor_slug: slug,
      phase: 'repair',
      prompt_summary: `${signature} on fixture "${brokenCase.case}"; `
        + `${winning ? `${winning.patcherName} patcher` : 'no patcher'} produced ${repaired ? 'a verified fix' : 'no verified fix'}`,
      files_touched: [
        relative(factoryRoot, manifest.extractorPath),
        ...(winning ? [relative(factoryRoot, winning.candidatePath)] : []),
      ],
      model: winning ? winning.result.model : (patcherNames.join('+')),
      iteration_n: attempts,
      outcome: {
        repaired: outcome.repaired,
        applied: outcome.applied,
        attempts: outcome.attempts,
        signature: outcome.signature,
        duration_ms: outcome.duration_ms,
      },
    });
  }

  return outcome;
}

function finish(fields) {
  const { started, ...rest } = fields;
  return { ...rest, duration_ms: Date.now() - started };
}

function summarizeRun(run) {
  return {
    pass: run.pass,
    extracted_count: run.extracted_count,
    schema_valid: run.schema_valid,
    failure_signature: run.failure_signature,
    failing_cases: run.failing_cases,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE = `
repair-loop.js — detect -> diagnose -> patch -> verify -> report

  --actor <slug>        actor to repair (required)
  --case <name>         broken fixture case (default: first failing repairable case)
  --patcher <a,b>       patcher chain (default: heuristic,llm)
  --max-attempts <n>    attempts per patcher (default: 2)
  --apply               write the verified patch back to the actor (default: dry run)
  --no-provenance       skip the provenance log entry (for experiments)
  --json                machine-readable output
  --help
`;

export function parseArgs(argv) {
  const args = { json: false, apply: false, provenance: true };
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === '--actor') args.slug = argv[++i];
    else if (t === '--case') args.caseName = argv[++i];
    else if (t === '--patcher') args.patchers = argv[++i].split(',').map((s) => s.trim()).filter(Boolean);
    else if (t === '--max-attempts') args.maxAttempts = Number(argv[++i]);
    else if (t === '--fixtures') args.fixturesDir = abs(argv[++i]);
    else if (t === '--apply') args.apply = true;
    else if (t === '--no-provenance') args.provenance = false;
    else if (t === '--json') args.json = true;
    else if (t === '--help' || t === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${t}`);
  }
  return args;
}

function abs(p) { return isAbsolute(p) ? p : resolve(process.cwd(), p); }

function report(outcome) {
  const lines = [];
  lines.push(`actor:     ${outcome.slug}`);
  lines.push(`case:      ${outcome.case || '(none)'}`);
  lines.push(`signature: ${outcome.signature || 'null'}`);
  lines.push('');
  for (const step of outcome.trace) {
    lines.push(`  [${step.stage}] ${step.message}`);
    if (step.data && step.data.notes) for (const note of step.data.notes) lines.push(`        - ${note}`);
    if (step.data && step.data.class_rename_candidates && step.data.class_rename_candidates.length) {
      for (const c of step.data.class_rename_candidates) {
        lines.push(`        ~ class rename candidate: .${c.from} -> .${c.to} (x${c.count}, conf ${c.confidence})`);
      }
    }
    if (step.data && step.data.attr_rename_candidates && step.data.attr_rename_candidates.length) {
      for (const c of step.data.attr_rename_candidates) {
        lines.push(`        ~ attr rename candidate: ${c.from} -> ${c.to} (x${c.count}, conf ${c.confidence})`);
      }
    }
    if (step.data && step.data.item_candidates) {
      for (const c of step.data.item_candidates) {
        lines.push(`        ~ item container candidate: "${c.selector}" (${c.method}, conf ${c.confidence})`);
      }
    }
    if (step.data && step.data.unresolved && step.data.unresolved.length) {
      for (const u of step.data.unresolved) lines.push(`        ! unresolved: ${u}`);
    }
  }
  lines.push('');
  lines.push(`RESULT repaired=${outcome.repaired} applied=${!!outcome.applied} attempts=${outcome.attempts} `
    + `signature=${outcome.signature || 'null'} patcher=${outcome.patcher || 'none'} duration_ms=${outcome.duration_ms}`);
  return lines.join('\n');
}

async function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (err) {
    process.stderr.write(`${err.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.help || !args.slug) {
    process.stdout.write(USAGE);
    process.exit(args.help ? 0 : 2);
  }
  try {
    const outcome = await repair(args);
    process.stdout.write(args.json ? `${JSON.stringify(outcome, null, 2)}\n` : `${report(outcome)}\n`);
    process.exit(outcome.repaired ? 0 : 1);
  } catch (err) {
    process.stderr.write(`repair-loop error: ${(process.env.FACTORY_DEBUG ? err.stack : err.message)}\n`);
    process.exit(2);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  await main();
}
