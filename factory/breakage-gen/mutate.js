#!/usr/bin/env node
/**
 * mutate.js — induced-breakage generator.
 *
 * Takes a healthy fixture and emits N mutated variants of it. This is how the repair loop
 * gets tested at a scale where its fix rate is a measurement rather than an anecdote: the
 * Phase 1 gate in PLAN.md (">=70% unattended fix rate on induced breakages") is meaningless
 * against two hand-written fixtures and meaningful against a few hundred generated ones.
 *
 * THE INVARIANT THAT MAKES THIS WORK
 * A mutation changes only the MARKUP, never the DATA. Every ground-truth value from the
 * healthy fixture must still be present in the mutated page, or the variant is discarded
 * and regenerated. That way the healthy fixture's expected.json remains valid ground truth
 * for every variant, and "did the repair work" has an exact, automatic answer.
 *
 * Generation is seeded and deterministic: the same --seed reproduces the same corpus, so a
 * regression in the repair loop is reproducible from the provenance log.
 *
 * USAGE
 *   node breakage-gen/mutate.js --actor job-board-scraper --count 20 --seed 42
 *   node breakage-gen/mutate.js --actor job-board-scraper --count 5 --ops CLASS_RENAME,WRAPPER_INSERT
 *   node breakage-gen/mutate.js --actor job-board-scraper --count 10 --include-detection
 *
 * Output (default /factory/harness/fixtures/.generated/<slug>/):
 *   healthy/            copy of the source fixture, so the repair loop has a last-known-good
 *   gen-0001/page.html  mutated markup
 *   gen-0001/expected.json  ground truth (identical items, or an expected signature)
 *   gen-0001/meta.json  url/status carried over from the source
 *   gen-0001/mutations.json  which operations were applied, for failure attribution
 *
 * Then:
 *   node harness/run-local.js --actor <slug> --fixtures <outdir>
 *   node repair/bench.js      --actor <slug> --fixtures <outdir>
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, cpSync } from 'node:fs';
import { join, resolve, dirname, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parse, serialize, elements, classListOf, textOf, RAW_TEXT_ELEMENTS } from '../lib/minidom.js';

const FACTORY_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------------------
// Mutation taxonomy
// ---------------------------------------------------------------------------

/**
 * Each entry: what real-world change it simulates, and which repair strategy it exercises.
 * `class: 'repair'` mutations must be fixable and are what the fix-rate gate measures.
 * `class: 'detect'` mutations must be CLASSIFIED correctly and must NOT be "repaired" —
 * they measure false-positive resistance, which matters just as much at portfolio scale.
 */
export const TAXONOMY = {
  CLASS_RENAME: {
    class: 'repair',
    simulates: 'CSS refactor / design-system migration. By far the most common real breakage.',
    exercises: 'value-matched selector re-derivation from shared classes',
  },
  ATTR_RENAME: {
    class: 'repair',
    simulates: 'data-* attribute renamed by a framework upgrade (data-job-id -> data-posting-id)',
    exercises: 'self-attribute value matching on the item container',
  },
  TAG_SWAP: {
    class: 'repair',
    simulates: 'semantic markup cleanup (article -> div, h2 -> h3)',
    exercises: 'preference for class-only selectors over tag-qualified ones',
  },
  WRAPPER_INSERT: {
    class: 'repair',
    simulates: 'a new layout/grid wrapper around the record list or around records',
    exercises: 'item-root inference by anchor containment rather than fixed depth',
  },
  CONTAINER_FLATTEN: {
    class: 'repair',
    simulates: 'removal of a nesting level during a markup simplification',
    exercises: 'the same inference in the opposite direction',
  },
  TEXT_CHROME: {
    class: 'repair',
    simulates: 'a value re-wrapped in an inner span/em, or padded with whitespace/&nbsp;',
    exercises: 'normalized-text matching and shallowest-node selector preference',
  },
  ID_RENAME: {
    class: 'repair',
    simulates: 'an inline data script renamed (#__JOB_DATA__ -> #__POSTINGS__)',
    exercises: 'embedded-JSON re-location by scanning all script tags',
  },
  JSON_KEY_RENAME: {
    class: 'repair',
    simulates: 'API serializer switched snake_case to camelCase',
    exercises: 'JSON key re-mapping by value intersection across records',
  },
  JSON_PATH_MOVE: {
    class: 'repair',
    simulates: 'the record array moved or renamed inside the embedded payload',
    exercises: 'recursive object-array discovery and join-key re-derivation',
  },
  NOISE_CLASS: {
    class: 'repair',
    simulates: 'utility/atomic CSS classes added without any structural change',
    exercises: 'FALSE-POSITIVE RESISTANCE — nothing should break, no repair should trigger',
  },
  BLOCK_PAGE: {
    class: 'detect',
    simulates: 'anti-bot interstitial served instead of content',
    exercises: 'HTTP_BLOCK classification ahead of SELECTOR_MISS; must NOT attempt a patch',
  },
  EMPTY_STATE_PAGE: {
    class: 'detect',
    simulates: 'a legitimate zero-result query',
    exercises: 'EMPTY_RESULT classification; must NOT attempt a patch',
  },
};

export const REPAIR_OPS = Object.keys(TAXONOMY).filter((k) => TAXONOMY[k].class === 'repair');
export const DETECT_OPS = Object.keys(TAXONOMY).filter((k) => TAXONOMY[k].class === 'detect');

// ---------------------------------------------------------------------------
// Deterministic RNG
// ---------------------------------------------------------------------------

export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return () => {
    state += 0x6d2b79f5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const sample = (rng, list, n) => {
  const pool = [...list];
  const out = [];
  while (out.length < n && pool.length) out.push(...pool.splice(Math.floor(rng() * pool.length), 1));
  return out;
};

const PREFIXES = ['posting', 'req', 'listing', 'card', 'entry', 'result', 'node'];
const SUFFIXES = ['', '-v2', '-new', '-x', '__root', '--main'];

function renameToken(rng, token) {
  const tail = token.includes('-') ? token.slice(token.indexOf('-') + 1) : token;
  const style = rng();
  if (style < 0.45) return `${pick(rng, PREFIXES)}-${tail}`;
  if (style < 0.7) return `${token}${pick(rng, SUFFIXES.filter(Boolean))}`;
  if (style < 0.85) return toCamel(token);
  return `${pick(rng, PREFIXES)}${Math.floor(rng() * 900 + 100)}`;
}

function toCamel(token) {
  return String(token).replace(/[-_]([a-z0-9])/g, (_, ch) => ch.toUpperCase());
}

// ---------------------------------------------------------------------------
// Mutation operations (all operate on a parsed tree, in place)
// ---------------------------------------------------------------------------

const OPERATIONS = {
  CLASS_RENAME(tree, rng) {
    const counts = new Map();
    for (const node of elements(tree)) for (const cls of classListOf(node)) counts.set(cls, (counts.get(cls) || 0) + 1);
    const candidates = [...counts.keys()];
    if (!candidates.length) return null;
    const chosen = sample(rng, candidates, Math.min(candidates.length, 1 + Math.floor(rng() * 4)));
    const mapping = {};
    for (const cls of chosen) mapping[cls] = renameToken(rng, cls);
    for (const node of elements(tree)) {
      const classes = classListOf(node);
      if (!classes.length) continue;
      const next = classes.map((cls) => mapping[cls] || cls);
      if (next.join(' ') !== classes.join(' ')) node.attrs.class = next.join(' ');
    }
    return { renamed: mapping };
  },

  ATTR_RENAME(tree, rng) {
    // Only data-* attributes: renaming href/src/id would change meaning, not just naming.
    const names = new Set();
    for (const node of elements(tree)) {
      for (const name of Object.keys(node.attrs || {})) if (name.startsWith('data-')) names.add(name);
    }
    if (!names.size) return null;
    const chosen = sample(rng, [...names], Math.min(names.size, 1 + Math.floor(rng() * 2)));
    const mapping = {};
    for (const name of chosen) mapping[name] = `data-${renameToken(rng, name.slice(5))}`;
    for (const node of elements(tree)) {
      for (const [from, to] of Object.entries(mapping)) {
        if (from in (node.attrs || {})) {
          node.attrs[to] = node.attrs[from];
          delete node.attrs[from];
        }
      }
    }
    return { renamed: mapping };
  },

  TAG_SWAP(tree, rng) {
    const swaps = { article: 'div', section: 'div', div: 'section', h2: 'h3', h3: 'h2', span: 'div', ul: 'div', li: 'div' };
    const targets = elements(tree).filter((node) => swaps[node.tag]);
    if (!targets.length) return null;
    const chosen = sample(rng, targets, Math.min(targets.length, 1 + Math.floor(rng() * 6)));
    const applied = {};
    for (const node of chosen) {
      const to = swaps[node.tag];
      applied[node.tag] = to;
      node.tag = to;
    }
    return { swapped: applied, nodes: chosen.length };
  },

  WRAPPER_INSERT(tree, rng) {
    const targets = elements(tree).filter((node) => node.parent && node.parent.type === 'element' && node.parent.tag !== '#document');
    if (!targets.length) return null;
    const chosen = sample(rng, targets, Math.min(targets.length, 1 + Math.floor(rng() * 3)));
    const classes = [];
    for (const node of chosen) {
      const cls = `${pick(rng, PREFIXES)}-wrap-${Math.floor(rng() * 90 + 10)}`;
      classes.push(cls);
      const wrapper = { type: 'element', tag: 'div', attrs: { class: cls }, children: [node], parent: node.parent };
      const index = node.parent.children.indexOf(node);
      node.parent.children[index] = wrapper;
      node.parent = wrapper;
    }
    return { wrappers: classes };
  },

  CONTAINER_FLATTEN(tree, rng) {
    const targets = elements(tree).filter((node) => (
      node.parent && node.parent.type === 'element' && node.parent.tag !== '#document'
      && node.children.filter((c) => c.type === 'element').length >= 1
      && !Object.keys(node.attrs || {}).some((a) => a.startsWith('data-'))
    ));
    if (!targets.length) return null;
    const node = pick(rng, targets);
    const index = node.parent.children.indexOf(node);
    for (const child of node.children) child.parent = node.parent;
    node.parent.children.splice(index, 1, ...node.children);
    return { flattened: `${node.tag}.${classListOf(node).join('.')}` };
  },

  TEXT_CHROME(tree, rng) {
    // Never touch raw-text elements: wrapping a <script> body in a <span> produces invalid
    // JSON, which is a generator bug masquerading as an unrepairable breakage.
    const targets = elements(tree).filter((node) => (
      !RAW_TEXT_ELEMENTS.has(node.tag)
      && node.children.length === 1 && node.children[0].type === 'text' && textOf(node)
    ));
    if (!targets.length) return null;
    const chosen = sample(rng, targets, Math.min(targets.length, 1 + Math.floor(rng() * 5)));
    for (const node of chosen) {
      const text = node.children[0];
      const mode = rng();
      if (mode < 0.6) {
        const span = { type: 'element', tag: 'span', attrs: { class: `txt-${Math.floor(rng() * 90 + 10)}` }, children: [text], parent: node };
        text.parent = span;
        node.children = [span];
      } else {
        // whitespace / nbsp padding: normalized text must be unchanged
        text.value = `\n   ${text.value.trim()}&nbsp; \n`;
      }
    }
    return { nodes: chosen.length };
  },

  ID_RENAME(tree, rng) {
    const targets = elements(tree).filter((node) => node.attrs && node.attrs.id);
    if (!targets.length) return null;
    const chosen = sample(rng, targets, Math.min(targets.length, 1 + Math.floor(rng() * 2)));
    const mapping = {};
    for (const node of chosen) {
      const from = node.attrs.id;
      const to = /^__.*__$/.test(from) ? `__${renameToken(rng, from.replace(/^__|__$/g, '')).toUpperCase()}__` : renameToken(rng, from);
      mapping[from] = to;
      node.attrs.id = to;
    }
    return { renamed: mapping };
  },

  JSON_KEY_RENAME(tree, rng) {
    return mutateJson(tree, rng, (payload, log) => {
      for (const { array } of findArrays(payload)) {
        const keys = [...new Set(array.flatMap((r) => Object.keys(r)))];
        const chosen = sample(rng, keys, Math.min(keys.length, 1 + Math.floor(rng() * 3)));
        for (const key of chosen) {
          const to = rng() < 0.6 ? toCamel(key) : `${key}_v2`;
          if (to === key) continue;
          log.renamed[key] = to;
          for (const record of array) {
            if (key in record) { record[to] = record[key]; delete record[key]; }
          }
        }
      }
    }, { renamed: {} });
  },

  JSON_PATH_MOVE(tree, rng) {
    return mutateJson(tree, rng, (payload, log) => {
      for (const [key, value] of Object.entries(payload)) {
        if (!Array.isArray(value) || !value.length || typeof value[0] !== 'object') continue;
        if (rng() < 0.5) {
          const to = renameToken(rng, key);
          payload[to] = value;
          delete payload[key];
          log.moved[key] = to;
        } else {
          const wrapper = `${pick(rng, PREFIXES)}Data`;
          payload[wrapper] = { [key]: value };
          delete payload[key];
          log.moved[key] = `${wrapper}.${key}`;
        }
        break;
      }
    }, { moved: {} });
  },

  NOISE_CLASS(tree, rng) {
    const targets = elements(tree);
    if (!targets.length) return null;
    const chosen = sample(rng, targets, Math.min(targets.length, 3 + Math.floor(rng() * 10)));
    for (const node of chosen) {
      const extra = `u-${pick(rng, ['flex', 'grid', 'mt2', 'px4', 'rounded', 'shadow'])}`;
      const classes = classListOf(node);
      if (!classes.includes(extra)) node.attrs.class = [...classes, extra].join(' ');
    }
    return { nodes: chosen.length, note: 'cosmetic only — must not break extraction' };
  },
};

function mutateJson(tree, rng, transform, log) {
  const scripts = elements(tree).filter((node) => node.tag === 'script' && node.children.some((c) => c.type === 'text'));
  for (const script of scripts) {
    const textNode = script.children.find((c) => c.type === 'text');
    let payload;
    try { payload = JSON.parse(textNode.value); } catch { continue; }
    transform(payload, log);
    textNode.value = `\n${JSON.stringify(payload, null, 2)}\n`;
    return log;
  }
  return null;
}

function findArrays(payload, depth = 0) {
  const out = [];
  if (depth > 4 || !payload || typeof payload !== 'object') return out;
  for (const value of Object.values(payload)) {
    if (Array.isArray(value) && value.length && value.every((v) => v && typeof v === 'object' && !Array.isArray(v))) {
      out.push({ array: value });
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...findArrays(value, depth + 1));
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Value-preservation guard
// ---------------------------------------------------------------------------

/** Every ground-truth value must survive the mutation, or the variant is invalid. */
export function collectGroundTruthValues(items) {
  const values = new Set();
  for (const item of items || []) {
    for (const value of Object.values(item)) {
      if (value === null || value === undefined || value === '') continue;
      values.add(String(value));
    }
  }
  return values;
}

export function preservesValues(html, values, { baseUrl } = {}) {
  const tree = parse(html);
  const texts = new Set();
  const attrValues = new Set();
  for (const node of elements(tree)) {
    texts.add(textOf(node));
    for (const value of Object.values(node.attrs || {})) attrValues.add(String(value).trim());
  }
  const missing = [];
  for (const value of values) {
    if (texts.has(value) || attrValues.has(value)) continue;
    // URLs are relative in markup but absolute in ground truth.
    if (baseUrl && /^https?:\/\//i.test(value)) {
      let relativeForm = null;
      try { const u = new URL(value); relativeForm = u.pathname + u.search; } catch { /* not a URL */ }
      if (relativeForm && attrValues.has(relativeForm)) continue;
    }
    // Values sourced from the embedded JSON blob live in no text node or attribute.
    if (/^-?\d+(\.\d+)?$/.test(value)) {
      if (new RegExp(`(^|[^\\w.-])${value}([^\\w.-]|$)`).test(html)) continue;
    } else if (html.includes(JSON.stringify(value))) {
      continue;
    }
    missing.push(value);
  }
  return { ok: missing.length === 0, missing };
}

// ---------------------------------------------------------------------------
// Variant generation
// ---------------------------------------------------------------------------

const BLOCK_PAGE_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Attention Required</title></head>
<body><div id="cf-challenge-running"><h1>403 Forbidden</h1>
<p>Access denied. Please verify you are human to continue.</p>
<form id="challenge-form"><div class="g-recaptcha"></div></form></div></body></html>
`;

const EMPTY_PAGE_HTML = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Open roles</title></head>
<body><main><h1>Open roles</h1><p class="result-count">0 open positions</p>
<div class="no-results"><p>No roles match your filters right now.</p></div></main></body></html>
`;

/**
 * Generate one variant.
 * @returns {{html: string, applied: object[], kind: 'repair'|'detect'}|null}
 */
export function generateVariant(sourceHtml, rng, { ops, maxOps = 4 }) {
  // Detection-class variants are a minority of the corpus on purpose: they measure
  // classification, not fix rate, and over-representing them would dilute the gate.
  const detectOp = ops.find((op) => TAXONOMY[op].class === 'detect' && rng() < 0.15);
  if (detectOp) {
    return {
      kind: 'detect',
      op: detectOp,
      html: detectOp === 'BLOCK_PAGE' ? BLOCK_PAGE_HTML : EMPTY_PAGE_HTML,
      applied: [{ op: detectOp, detail: { replaced: 'entire page' } }],
    };
  }

  const repairOps = ops.filter((op) => TAXONOMY[op].class === 'repair');
  if (!repairOps.length) return null;
  const count = 1 + Math.floor(rng() * Math.min(maxOps, repairOps.length));
  const chosen = sample(rng, repairOps, count);

  const tree = parse(sourceHtml);
  const applied = [];
  for (const op of chosen) {
    const detail = OPERATIONS[op](tree, rng);
    if (detail) applied.push({ op, detail });
  }
  if (!applied.length) return null;
  return { kind: 'repair', html: serialize(tree), applied };
}

/**
 * Generate a whole corpus.
 * @param {object} options { slug, count, seed, ops, outDir, sourceDir, maxOps }
 */
export function generateCorpus(options) {
  const {
    slug, count = 10, seed = 1, maxOps = 4,
    sourceDir, outDir, includeDetection = false,
  } = options;

  const sourceHtml = readFileSync(join(sourceDir, 'page.html'), 'utf8');
  const expected = JSON.parse(readFileSync(join(sourceDir, 'expected.json'), 'utf8'));
  const meta = existsSync(join(sourceDir, 'meta.json'))
    ? JSON.parse(readFileSync(join(sourceDir, 'meta.json'), 'utf8')) : {};
  const values = collectGroundTruthValues(expected.items);

  const ops = options.ops && options.ops.length
    ? options.ops
    : (includeDetection ? [...REPAIR_OPS, ...DETECT_OPS] : REPAIR_OPS);

  if (existsSync(outDir)) rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });
  cpSync(sourceDir, join(outDir, 'healthy'), { recursive: true });

  const rng = makeRng(seed);
  const manifest = { slug, seed, count, ops, generated_at: new Date().toISOString(), variants: [] };
  let produced = 0;
  let discarded = 0;
  let attempts = 0;

  while (produced < count && attempts < count * 20) {
    attempts += 1;
    const variant = generateVariant(sourceHtml, rng, { ops, maxOps });
    if (!variant) continue;

    if (variant.kind === 'repair') {
      const guard = preservesValues(variant.html, values, { baseUrl: meta.url });
      if (!guard.ok) { discarded += 1; continue; }
    }

    produced += 1;
    const caseName = `gen-${String(produced).padStart(4, '0')}`;
    const caseDir = join(outDir, caseName);
    mkdirSync(caseDir, { recursive: true });
    writeFileSync(join(caseDir, 'page.html'), variant.html, 'utf8');
    writeFileSync(join(caseDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`, 'utf8');

    const caseExpected = variant.kind === 'detect'
      ? {
        case: caseName,
        description: `Generated ${variant.op} page. Must be CLASSIFIED, not repaired.`,
        expect: { kind: 'signature', failure_signature: variant.op === 'BLOCK_PAGE' ? 'HTTP_BLOCK' : 'EMPTY_RESULT' },
      }
      : {
        case: caseName,
        description: `Generated breakage: ${variant.applied.map((a) => a.op).join(' + ')}. Ground truth is unchanged by construction.`,
        derivedFrom: 'healthy',
        expect: { kind: 'items' },
        items: expected.items,
      };
    writeFileSync(join(caseDir, 'expected.json'), `${JSON.stringify(caseExpected, null, 2)}\n`, 'utf8');
    writeFileSync(join(caseDir, 'mutations.json'), `${JSON.stringify({ case: caseName, kind: variant.kind, applied: variant.applied }, null, 2)}\n`, 'utf8');

    manifest.variants.push({ case: caseName, kind: variant.kind, ops: variant.applied.map((a) => a.op) });
  }

  manifest.produced = produced;
  manifest.discarded_for_value_loss = discarded;
  writeFileSync(join(outDir, 'corpus.json'), `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');
  return manifest;
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

const USAGE = `
mutate.js — induced-breakage generator

  --actor <slug>          actor whose fixtures to mutate (required)
  --count <n>             number of variants (default 10)
  --seed <n>              PRNG seed; same seed = same corpus (default 1)
  --ops <A,B,C>           restrict to these operations (default: all repair-class ops)
  --include-detection     also emit BLOCK_PAGE / EMPTY_STATE_PAGE variants
  --max-ops <n>           max operations per variant (default 4)
  --source <case>         source fixture case (default "healthy")
  --out <dir>             output directory (default harness/fixtures/.generated/<slug>)
  --taxonomy              print the mutation taxonomy and exit
  --json
`;

function parseArgs(argv) {
  const args = { count: 10, seed: 1, maxOps: 4, source: 'healthy', json: false, includeDetection: false };
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (t === '--actor') args.slug = argv[++i];
    else if (t === '--count') args.count = Number(argv[++i]);
    else if (t === '--seed') args.seed = Number(argv[++i]);
    else if (t === '--ops') args.ops = argv[++i].split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
    else if (t === '--include-detection') args.includeDetection = true;
    else if (t === '--max-ops') args.maxOps = Number(argv[++i]);
    else if (t === '--source') args.source = argv[++i];
    else if (t === '--out') args.out = isAbsolute(argv[++i - 0]) ? argv[i] : resolve(process.cwd(), argv[i]);
    else if (t === '--taxonomy') args.taxonomy = true;
    else if (t === '--json') args.json = true;
    else if (t === '--help' || t === '-h') args.help = true;
    else throw new Error(`Unknown argument: ${t}`);
  }
  return args;
}

function main() {
  let args;
  try { args = parseArgs(process.argv.slice(2)); } catch (err) {
    process.stderr.write(`${err.message}\n${USAGE}`);
    process.exit(2);
  }
  if (args.taxonomy) {
    process.stdout.write(`${JSON.stringify(TAXONOMY, null, 2)}\n`);
    return;
  }
  if (args.help || !args.slug) {
    process.stdout.write(USAGE);
    process.exit(args.help ? 0 : 2);
  }
  for (const op of args.ops || []) {
    if (!TAXONOMY[op]) { process.stderr.write(`Unknown operation "${op}". Known: ${Object.keys(TAXONOMY).join(', ')}\n`); process.exit(2); }
  }

  const sourceDir = join(FACTORY_ROOT, 'harness', 'fixtures', args.slug, args.source);
  const outDir = args.out || join(FACTORY_ROOT, 'harness', 'fixtures', '.generated', args.slug);
  const manifest = generateCorpus({ ...args, sourceDir, outDir });

  if (args.json) {
    process.stdout.write(`${JSON.stringify(manifest, null, 2)}\n`);
  } else {
    process.stdout.write(`generated ${manifest.produced} variant(s) into ${outDir}\n`);
    process.stdout.write(`discarded for ground-truth value loss: ${manifest.discarded_for_value_loss}\n`);
    for (const v of manifest.variants) process.stdout.write(`  ${v.case}  [${v.kind}]  ${v.ops.join(' + ')}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))) {
  main();
}
