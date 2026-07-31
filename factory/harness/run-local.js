#!/usr/bin/env node
/**
 * run-local.js — the offline test harness.
 *
 * Runs an actor's EXTRACTION MODULE against stored HTML fixtures. No network, no Docker,
 * no Apify account, no node_modules. That constraint is not an aesthetic preference: the
 * build environment's egress is blocked at the proxy (see /factory/NETWORK-PROBE.md), and
 * more importantly a repair loop that needs the live internet to verify a fix is a repair
 * loop that cannot run unattended at 3am when the target site is the thing that's broken.
 *
 * It deliberately does NOT load src/main.js. Orchestration needs apify/crawlee; extraction
 * needs nothing. That split is the whole reason the harness can be this cheap to run, and
 * it is why repairs patch extractors only.
 *
 * USAGE
 *   node harness/run-local.js --actor job-board-scraper
 *   node harness/run-local.js --actor job-board-scraper --case mutated-v1
 *   node harness/run-local.js --actor job-board-scraper --extractor /tmp/candidate.js --json
 *   node harness/run-local.js --actor job-board-scraper --fixtures /tmp/generated --json
 *
 * EXIT CODE 0 when every selected case passes, 1 otherwise.
 *
 * RESULT (--json)
 *   { pass, extracted_count, schema_valid, failure_signature, actor_slug, cases: [...] }
 *   `failure_signature` is the signature of the first failing case, and is one of
 *   SELECTOR_MISS | SCHEMA_DRIFT | EMPTY_RESULT | HTTP_BLOCK | PARSE_ERROR (see lib/classify.js).
 */

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { createDoc } from '../lib/dom-adapter.js';
import { classify } from './lib/classify.js';
import { validateItems, compareItems } from './lib/schema.js';

export const FACTORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Fixture + actor loading
// ---------------------------------------------------------------------------

/**
 * Resolve an actor by slug. Two locations are searched, in order:
 *   1. /factory/actors/<slug>   — reference and in-development actors (the proving ground)
 *   2. /actors/<slug>           — published units, per the repo layout in the root README
 * An actor is identified by its factory.json manifest, not its path, so the tooling works
 * unchanged wherever an actor lives.
 */
export function loadActorManifest(slug, factoryRoot = FACTORY_ROOT) {
  const searchDirs = [
    join(factoryRoot, 'actors', slug),
    join(factoryRoot, '..', 'actors', slug),
  ];
  const actorDir = searchDirs.find((dir) => existsSync(join(dir, 'factory.json')));
  if (!actorDir) {
    throw new Error(
      `No factory.json for actor "${slug}". Looked in:\n  ${searchDirs.join('\n  ')}`,
    );
  }
  const manifest = JSON.parse(readFileSync(join(actorDir, 'factory.json'), 'utf8'));
  return { ...manifest, actorDir, extractorPath: join(actorDir, manifest.extractor) };
}

/** Dynamic import with a cache-buster so the repair loop can re-import a rewritten file. */
export async function loadExtractor(extractorPath) {
  const url = `${pathToFileURL(extractorPath).href}?v=${Date.now()}-${Math.random()}`;
  const module = await import(url);
  if (typeof module.extract !== 'function') {
    throw new Error(`${extractorPath} does not export extract()`);
  }
  if (!module.SCHEMA) throw new Error(`${extractorPath} does not export SCHEMA`);
  return module;
}

export function listCases(fixturesDir) {
  if (!existsSync(fixturesDir)) throw new Error(`Fixtures directory not found: ${fixturesDir}`);
  return readdirSync(fixturesDir)
    .filter((name) => !name.startsWith('.'))
    .filter((name) => statSync(join(fixturesDir, name)).isDirectory())
    .filter((name) => existsSync(join(fixturesDir, name, 'page.html')))
    .sort();
}

export function loadCase(fixturesDir, caseName) {
  const dir = join(fixturesDir, caseName);
  const html = readFileSync(join(dir, 'page.html'), 'utf8');
  const metaPath = join(dir, 'meta.json');
  const expectedPath = join(dir, 'expected.json');
  const meta = existsSync(metaPath) ? JSON.parse(readFileSync(metaPath, 'utf8')) : {};
  const expected = existsSync(expectedPath) ? JSON.parse(readFileSync(expectedPath, 'utf8')) : { expect: { kind: 'items' }, items: [] };
  return { name: caseName, dir, html, meta, expected };
}

// ---------------------------------------------------------------------------
// Execution
// ---------------------------------------------------------------------------

/**
 * Run one fixture case against a loaded extractor module.
 * @returns {{case: string, pass: boolean, extracted_count: number, schema_valid: boolean,
 *            failure_signature: string|null, reason: string, detail: object}}
 */
export function runCase(extractorModule, fixtureCase) {
  const ctx = {
    url: fixtureCase.meta.url || null,
    statusCode: fixtureCase.meta.statusCode === undefined ? 200 : fixtureCase.meta.statusCode,
    scrapedAt: fixtureCase.meta.scrapedAt || '1970-01-01T00:00:00.000Z',
  };

  let items = [];
  let diagnostics = null;
  let error = null;
  try {
    const doc = createDoc(fixtureCase.html);
    const result = extractorModule.extract(doc, ctx);
    items = result.items || [];
    diagnostics = result.diagnostics || null;
  } catch (err) {
    error = err;
  }

  const schemaReport = error ? { valid: false, errors: [error.message], fieldMisses: {}, checked: 0 }
    : validateItems(items, extractorModule.SCHEMA);

  const expectation = fixtureCase.expected.expect || { kind: 'items' };
  const groundTruth = Array.isArray(fixtureCase.expected.items) ? fixtureCase.expected.items : null;
  const comparison = (!error && expectation.kind === 'items' && groundTruth)
    ? compareItems(items, groundTruth)
    : null;

  const { signature, reason } = classify({ error, diagnostics, items, schemaReport, comparison });

  let pass;
  if (expectation.kind === 'signature') {
    pass = signature === expectation.failure_signature;
  } else {
    pass = signature === null && (!comparison || comparison.match);
  }

  return {
    case: fixtureCase.name,
    pass,
    extracted_count: items.length,
    schema_valid: schemaReport.valid,
    failure_signature: signature,
    reason,
    detail: {
      expectation,
      itemNodesFound: diagnostics ? diagnostics.itemNodesFound : null,
      itemSelector: diagnostics ? diagnostics.itemSelector : null,
      fieldMisses: schemaReport.fieldMisses,
      schemaErrors: schemaReport.errors.slice(0, 8),
      comparison: comparison ? { match: comparison.match, summary: comparison.summary, mismatches: comparison.mismatches.slice(0, 8) } : null,
      embedded: diagnostics ? diagnostics.embedded : null,
    },
    items,
  };
}

/**
 * Run every selected fixture case for an actor.
 * @param {object} options { slug, caseName?, extractorPath?, fixturesDir?, factoryRoot? }
 */
export async function runHarness(options) {
  const started = Date.now();
  const factoryRoot = options.factoryRoot || FACTORY_ROOT;
  const manifest = loadActorManifest(options.slug, factoryRoot);
  const extractorPath = options.extractorPath || manifest.extractorPath;
  const fixturesDir = options.fixturesDir || join(factoryRoot, 'harness', 'fixtures', options.slug);

  const extractorModule = await loadExtractor(extractorPath);
  const caseNames = options.caseName ? [options.caseName] : listCases(fixturesDir);
  if (!caseNames.length) throw new Error(`No fixture cases found in ${fixturesDir}`);

  const cases = caseNames.map((name) => runCase(extractorModule, loadCase(fixturesDir, name)));
  const failing = cases.filter((c) => !c.pass);

  return {
    actor_slug: options.slug,
    extractor: extractorPath,
    fixtures: fixturesDir,
    pass: failing.length === 0,
    extracted_count: cases.reduce((sum, c) => sum + c.extracted_count, 0),
    schema_valid: cases.every((c) => c.schema_valid || (c.detail.expectation.kind === 'signature')),
    failure_signature: failing.length ? failing[0].failure_signature : null,
    failing_cases: failing.map((c) => c.case),
    cases: cases.map(({ items, ...rest }) => rest),
    duration_ms: Date.now() - started,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function parseArgs(argv) {
  const args = { json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    const next = () => argv[++i];
    if (token === '--actor') args.slug = next();
    else if (token === '--case') args.caseName = next();
    else if (token === '--extractor') args.extractorPath = absolutize(next());
    else if (token === '--fixtures') args.fixturesDir = absolutize(next());
    else if (token === '--json') args.json = true;
    else if (token === '--help' || token === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function absolutize(p) { return isAbsolute(p) ? p : resolve(process.cwd(), p); }

const USAGE = `
run-local.js — offline fixture harness

  --actor <slug>       actor to test (must have /factory/actors/<slug>/factory.json)
  --case <name>        run a single fixture case
  --extractor <path>   override the extractor module (used by the repair loop)
  --fixtures <dir>     override the fixtures directory (used by breakage-gen)
  --json               emit the machine-readable result only
  --help
`;

function report(result) {
  const mark = (ok) => (ok ? 'PASS' : 'FAIL');
  const lines = [];
  lines.push(`actor:     ${result.actor_slug}`);
  lines.push(`extractor: ${result.extractor}`);
  lines.push(`fixtures:  ${result.fixtures}`);
  lines.push('');
  for (const c of result.cases) {
    lines.push(`[${mark(c.pass)}] ${c.case}`);
    lines.push(`        extracted_count=${c.extracted_count}  schema_valid=${c.schema_valid}  failure_signature=${c.failure_signature || 'null'}`);
    lines.push(`        expected: ${c.detail.expectation.kind === 'signature' ? `signature ${c.detail.expectation.failure_signature}` : 'ground-truth items'}`);
    lines.push(`        reason:   ${c.reason}`);
    if (!c.pass && c.detail.comparison && !c.detail.comparison.match) {
      lines.push(`        diff:     ${c.detail.comparison.summary}`);
    }
  }
  lines.push('');
  lines.push(`RESULT ${mark(result.pass)}  cases=${result.cases.length}  failing=[${result.failing_cases.join(', ')}]  extracted_count=${result.extracted_count}  failure_signature=${result.failure_signature || 'null'}  duration_ms=${result.duration_ms}`);
  return lines.join('\n');
}

async function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`${err.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.help || !args.slug) {
    process.stdout.write(USAGE);
    process.exit(args.help ? 0 : 2);
  }

  try {
    const result = await runHarness(args);
    process.stdout.write(args.json ? `${JSON.stringify(result, null, 2)}\n` : `${report(result)}\n`);
    process.exit(result.pass ? 0 : 1);
  } catch (err) {
    if (args.json) {
      process.stdout.write(`${JSON.stringify({ pass: false, failure_signature: 'HARNESS_ERROR', error: err.message }, null, 2)}\n`);
    } else {
      process.stderr.write(`harness error: ${(process.env.FACTORY_DEBUG ? err.stack : err.message)}\n`);
    }
    process.exit(2);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  await main();
}
