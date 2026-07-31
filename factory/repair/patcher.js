/**
 * patcher.js — the pluggable patch interface (stage 3 of the repair loop).
 *
 * A patcher takes a PatchRequest and returns a PatchResult. Nothing else. It does not
 * decide whether to run, does not verify its own work, and does not write to disk — the
 * loop in repair-loop.js owns all of that, so swapping a heuristic patcher for an LLM
 * patcher changes exactly one line of configuration and nothing about the safety envelope.
 *
 * PatchRequest {
 *   slug            string
 *   signature       'SELECTOR_MISS' | 'SCHEMA_DRIFT' | ...
 *   diagnosis       output of ./diagnose.js
 *   config          the extractor's current CONFIG object
 *   extractorPath   absolute path to the extractor module
 *   extractorSource full current source text of the extractor
 *   extractorModule the imported module (for in-process trial evaluation)
 *   knownGoodItems  ground-truth records from the last-known-good fixture
 *   brokenHtml      the failing page
 *   goodHtml        the last-known-good page
 *   ctx             { url, statusCode, scrapedAt }
 *   iteration       1-based attempt number
 * }
 *
 * PatchResult {
 *   patched     boolean
 *   config      object|null   the proposed replacement CONFIG
 *   source      string|null   full replacement source for the extractor file
 *   model       string        'heuristic' | a model id
 *   confidence  number        0..1, patcher's own estimate
 *   notes       string[]      human-readable trace, appended to the provenance entry
 * }
 *
 * INVARIANT: a patcher may only change the FACTORY:CONFIG block. rewriteConfigBlock()
 * enforces it structurally — everything outside the markers is copied byte-for-byte. This
 * is the guardrail that makes unattended repair acceptable: a patch cannot introduce new
 * imports, new I/O, or new control flow, so the blast radius of a bad patch is bounded to
 * "the extractor still fails", which the verify stage catches.
 */

export const CONFIG_START_MARKER = 'FACTORY:CONFIG-START';
export const CONFIG_END_MARKER = 'FACTORY:CONFIG-END';

/**
 * Locate the config block in an extractor's source.
 * @returns {{startLine: number, endLine: number, body: string, lines: string[]}}
 */
export function findConfigBlock(source) {
  const lines = source.split('\n');
  const startLine = lines.findIndex((line) => line.includes(CONFIG_START_MARKER));
  const endLine = lines.findIndex((line) => line.includes(CONFIG_END_MARKER));
  if (startLine === -1 || endLine === -1 || endLine <= startLine) {
    throw new Error(
      'patcher: extractor has no FACTORY:CONFIG block. Every extractor must delimit its '
      + 'config with the markers from /factory/template/src/extractors/listing.js — the '
      + 'repair loop refuses to edit a file it cannot bound.',
    );
  }
  return {
    startLine,
    endLine,
    lines,
    body: lines.slice(startLine + 1, endLine).join('\n'),
  };
}

/**
 * Replace the config block with a serialized new config, preserving every other byte.
 * @param {string} source
 * @param {object} newConfig  must be JSON-serializable
 * @returns {string}
 */
export function rewriteConfigBlock(source, newConfig) {
  const { startLine, endLine, lines } = findConfigBlock(source);
  const serialized = JSON.stringify(newConfig, null, 2);
  if (serialized === undefined) throw new Error('patcher: config is not JSON-serializable');
  const replacement = `export const CONFIG = ${serialized};`;
  return [...lines.slice(0, startLine + 1), replacement, ...lines.slice(endLine)].join('\n');
}

/** Sanity gate applied to every patch before it is written or verified. */
export function validatePatch(originalSource, patchedSource, newConfig) {
  const problems = [];
  if (!patchedSource || typeof patchedSource !== 'string') problems.push('empty patched source');
  if (!newConfig || typeof newConfig !== 'object') problems.push('config is not an object');
  if (newConfig && !newConfig.item) problems.push('config.item is missing');
  if (newConfig && (!newConfig.fields || !Object.keys(newConfig.fields).length)) problems.push('config.fields is empty');

  try {
    const before = findConfigBlock(originalSource);
    const after = findConfigBlock(patchedSource);
    const outsideBefore = [...before.lines.slice(0, before.startLine), ...before.lines.slice(before.endLine)].join('\n');
    const outsideAfter = [...after.lines.slice(0, after.startLine), ...after.lines.slice(after.endLine)].join('\n');
    if (outsideBefore !== outsideAfter) problems.push('patch modified code outside the FACTORY:CONFIG block');
  } catch (err) {
    problems.push(err.message);
  }

  if (/\bimport\s|\brequire\s*\(|\bprocess\.|\bfetch\s*\(/.test(JSON.stringify(newConfig || {}))) {
    problems.push('config contains code-like content');
  }
  return { ok: problems.length === 0, problems };
}

/**
 * Trial-run a candidate config in-process, without touching disk.
 * Used by patchers to reject their own bad ideas cheaply, and by the loop as a pre-filter
 * before the authoritative out-of-process harness verification.
 *
 * @returns {{items: object[], diagnostics: object|null, error: Error|null}}
 */
export function trialRun(extractorModule, doc, ctx, candidateConfig) {
  try {
    const result = extractorModule.extract(doc, ctx, candidateConfig);
    return { items: result.items || [], diagnostics: result.diagnostics || null, error: null };
  } catch (error) {
    return { items: [], diagnostics: null, error };
  }
}

/** Registry of available patchers. Add new strategies here, not in the loop. */
export async function selectPatcher(name) {
  if (name === 'heuristic') return (await import('./patchers/heuristic-patcher.js')).default;
  if (name === 'llm') return (await import('./patchers/llm-patcher.js')).default;
  throw new Error(`Unknown patcher "${name}" (available: heuristic, llm)`);
}
