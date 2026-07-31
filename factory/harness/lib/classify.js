/**
 * Failure-signature classification.
 *
 * The signature is the single most important output of the whole factory: it is what the
 * monitor alerts on, what routes a breakage to the repair loop, and what the repair loop
 * uses to choose a strategy. Getting the ORDER right matters more than getting any single
 * rule right, because several conditions co-occur (a block page and a broken selector both
 * yield zero items) and the first match wins.
 *
 *   1. PARSE_ERROR   — the extractor threw. Never re-classify; a throwing extractor is a
 *                      code fault (often a bad patch), not a site change. The repair loop
 *                      uses this to reject its own candidate patches.
 *   2. HTTP_BLOCK    — anti-bot / auth / rate-limit response. Fix with proxies and
 *                      sessions, NOT with selector edits. Must precede SELECTOR_MISS.
 *   3. EMPTY_RESULT  — the page explicitly says "no results". The site is healthy; the
 *                      query matched nothing. Must precede SELECTOR_MISS or every narrow
 *                      customer query opens a false repair ticket.
 *   4. SELECTOR_MISS — the item selector matched zero nodes on an otherwise normal page.
 *                      The classic upstream-markup breakage; the repair loop's main target.
 *   5. SCHEMA_DRIFT  — records were found but their fields are missing, renamed, or hold
 *                      the wrong values. Partial breakage: usually a field-level rename.
 *
 * A sixth outcome, EMPTY_RESULT-by-exhaustion, covers "items selector matched but produced
 * zero records" — rare, and folded into EMPTY_RESULT deliberately rather than inventing a
 * signature the repair loop has no strategy for.
 */

export const SIGNATURES = Object.freeze([
  'PARSE_ERROR',
  'HTTP_BLOCK',
  'EMPTY_RESULT',
  'SELECTOR_MISS',
  'SCHEMA_DRIFT',
]);

/** Signatures the repair loop should attempt to patch. The rest need a different fix. */
export const REPAIRABLE_SIGNATURES = Object.freeze(['SELECTOR_MISS', 'SCHEMA_DRIFT']);

/**
 * @param {object} args
 * @param {Error|null} args.error         exception thrown by the extractor, if any
 * @param {object|null} args.diagnostics  engine diagnostics
 * @param {object[]} args.items           extracted records
 * @param {object} args.schemaReport      output of validateItems()
 * @param {object|null} args.comparison   output of compareItems(), null when no ground truth
 * @returns {{signature: string|null, reason: string}}
 */
export function classify({ error, diagnostics, items, schemaReport, comparison }) {
  if (error) {
    return { signature: 'PARSE_ERROR', reason: `extractor threw: ${error.message}` };
  }
  if (diagnostics && diagnostics.errors && diagnostics.errors.length) {
    const first = diagnostics.errors[0];
    return { signature: 'PARSE_ERROR', reason: `engine error at ${first.where}: ${first.message}` };
  }
  if (diagnostics && diagnostics.block && diagnostics.block.blocked) {
    return { signature: 'HTTP_BLOCK', reason: diagnostics.block.reason };
  }
  if (diagnostics && diagnostics.emptyState && diagnostics.emptyState.detected) {
    return { signature: 'EMPTY_RESULT', reason: diagnostics.emptyState.reason };
  }
  if (diagnostics && diagnostics.itemNodesFound === 0) {
    return {
      signature: 'SELECTOR_MISS',
      reason: `item selector "${diagnostics.itemSelector}" matched 0 nodes`,
    };
  }
  if (!items || items.length === 0) {
    return { signature: 'EMPTY_RESULT', reason: 'item nodes matched but produced no records' };
  }
  if (schemaReport && !schemaReport.valid) {
    return { signature: 'SCHEMA_DRIFT', reason: schemaReport.errors.slice(0, 3).join('; ') };
  }
  if (comparison && !comparison.match) {
    return { signature: 'SCHEMA_DRIFT', reason: comparison.summary };
  }
  return { signature: null, reason: 'ok' };
}
