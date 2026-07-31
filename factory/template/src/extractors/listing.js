/**
 * EXTRACTOR — the only file that knows what the target page looks like.
 *
 * Rules for every extractor in the factory (enforced by review + the harness):
 *   1. NO imports except the vendored, zero-dependency ../lib/extract-engine.js.
 *      No cheerio, no apify, no fs, no network. This is what lets /factory/harness run it
 *      offline and what lets /factory/repair rewrite it safely.
 *   2. All target-specific knowledge lives inside the FACTORY:CONFIG block below, and that
 *      block must stay strictly JSON-serializable. The auto-repair patchers regenerate the
 *      block wholesale; anything you put there that JSON cannot round-trip is destroyed.
 *   3. Export SCHEMA. The harness validates against it, and it is the source of truth for
 *      the dataset field docs in README.md.
 *   4. Orchestration (paging, retries, proxies, concurrency) belongs in src/main.js.
 *      Repairs patch extractors, never orchestration.
 */

import { extractList } from '../lib/extract-engine.js';

export const META = {
  slug: 'REPLACE-ME-actor-slug',
  target: 'Human-readable description of the page type this parses',
  lastVerified: '1970-01-01',
};

/* ---8<--- FACTORY:CONFIG-START — auto-repair rewrites this block verbatim; JSON only ---8<--- */
export const CONFIG = {
  "version": 1,
  "blockSignals": {
    "selectors": ["#challenge-form", ".g-recaptcha", "#cf-challenge-running"],
    "textPatterns": [
      "access denied",
      "verify you are human",
      "enable javascript and cookies",
      "403 forbidden",
      "unusual traffic"
    ]
  },
  "emptyState": {
    "selectors": [".no-results", ".empty-state"],
    "textPatterns": ["no results found", "0 results"]
  },
  "item": ".listing-card",
  "fields": {
    "itemId": { "at": ":self", "attr": "data-item-id", "required": true },
    "title": { "at": ".listing-title", "text": true, "required": true },
    "url": { "at": "a.listing-link", "attr": "href", "required": true },
    "price": { "at": ".listing-price", "text": true, "cast": "number", "required": false }
  }
};
/* ---8<--- FACTORY:CONFIG-END ---8<--- */

/** Output contract. Keep in sync with the README "Dataset fields" table. */
export const SCHEMA = {
  itemId: { type: 'string', required: true, description: 'Stable id from the source page' },
  title: { type: 'string', required: true, description: 'Listing title' },
  url: { type: 'string', required: true, description: 'Canonical URL of the listing' },
  price: { type: 'number', required: false, description: 'Price, numeric, source currency' },
};

/**
 * Extract every record from one page.
 * @param {object} doc document adapter (/factory/lib/dom-adapter.js interface)
 * @param {{url?: string, statusCode?: number}} [ctx]
 * @param {object|null} [configOverride] trial config — the repair loop evaluates candidate
 *        configs in-process before writing anything to disk. Production never passes this.
 * @returns {{items: object[], diagnostics: object}}
 */
export function extract(doc, ctx = {}, configOverride = null) {
  const { items, diagnostics } = extractList(doc, configOverride || CONFIG, ctx);
  const normalized = items.map((item) => ({
    ...item,
    url: absolutize(item.url, ctx.url),
    scrapedAt: ctx.scrapedAt || new Date().toISOString(),
    sourceUrl: ctx.url || null,
  }));
  return { items: normalized, diagnostics };
}

/** Post-processing that is target-independent stays here, out of CONFIG. */
function absolutize(href, base) {
  if (!href || !base) return href || null;
  if (/^https?:\/\//i.test(href)) return href;
  try { return new URL(href, base).toString(); } catch { return href; }
}

export default { META, CONFIG, SCHEMA, extract };
