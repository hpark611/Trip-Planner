/**
 * extract-engine — config-driven list extraction. ZERO dependencies, ZERO I/O.
 *
 * This file is VENDORED into every actor (actors are self-contained containers, so they
 * cannot import from /factory/lib). It is byte-identical across actors; the factory's
 * `scaffold` step copies it. Do not add imports to it — its whole value is that it runs
 * unchanged inside the Apify container AND inside the offline harness.
 *
 * THE CONTRACT THAT MAKES AUTO-REPAIR TRACTABLE
 * -------------------------------------------------------------------------------------
 * An extractor is (a) a JSON-serializable CONFIG object describing *where* data lives and
 * (b) a call into this engine describing *how* to walk it. Upstream sites break (a), never
 * (b). So a repair is a rewrite of a JSON blob — something a heuristic or an LLM can do
 * reliably and something we can verify mechanically — instead of a rewrite of imperative
 * crawl code. Keep CONFIG strictly JSON-serializable: no functions, no regexes, no
 * comments inside the block. /factory/repair/patchers/* regenerates that block verbatim.
 *
 * CONFIG SHAPE
 * {
 *   version: 1,
 *   blockSignals: {                       // how we recognise an anti-bot / error page
 *     selectors:    ['#cf-challenge'],
 *     textPatterns: ['access denied']     // lowercased substring match against page text
 *   },
 *   emptyState: {                         // a legitimate "0 results" page, NOT a breakage
 *     selectors:    ['.no-results'],
 *     textPatterns: ['no roles match']
 *   },
 *   item: '.job-card',                    // selector for one record's container
 *   fields: {
 *     jobId: { at: ':self', attr: 'data-job-id', required: true },
 *     title: { at: '.job-title', text: true,     required: true },
 *     url:   { at: 'a.job-link', attr: 'href',   required: true },
 *     salary:{ at: '.pay', text: true, cast: 'number', required: false }
 *   },
 *   embedded: {                           // optional: merge fields from an inline JSON blob
 *     at: 'script#__JOB_DATA__',
 *     arrayPath: 'jobs',                  // dot path to an array of objects
 *     joinOn: { itemField: 'jobId', jsonKey: 'id' },
 *     fields: { salaryMin: 'salary_min' } // outputField -> json key
 *   }
 * }
 *
 * `at: ':self'` addresses the item container itself.
 */

export const ENGINE_VERSION = 1;

/**
 * Run a config against a document adapter (see /factory/lib/dom-adapter.js).
 * Never throws for data-shape reasons — it reports. Only a genuine programming fault
 * escapes, and the harness classifies that as PARSE_ERROR.
 *
 * @param {object} doc  document adapter
 * @param {object} config
 * @param {object} [ctx] { url, statusCode }
 * @returns {{items: object[], diagnostics: object}}
 */
export function extractList(doc, config, ctx = {}) {
  const diagnostics = {
    engineVersion: ENGINE_VERSION,
    url: ctx.url || null,
    statusCode: ctx.statusCode === undefined ? null : ctx.statusCode,
    block: detectBlock(doc, config, ctx),
    emptyState: detectEmptyState(doc, config),
    itemSelector: config.item,
    itemNodesFound: 0,
    fieldStats: {},
    embedded: null,
    errors: [],
  };

  for (const name of Object.keys(config.fields || {})) {
    diagnostics.fieldStats[name] = { found: 0, missing: 0, empty: 0 };
  }

  if (diagnostics.block.blocked || diagnostics.emptyState.detected) {
    return { items: [], diagnostics };
  }

  let itemNodes = [];
  try {
    itemNodes = doc.selectAll(config.item);
  } catch (err) {
    diagnostics.errors.push({ where: 'item-selector', message: err.message });
    return { items: [], diagnostics };
  }
  diagnostics.itemNodesFound = itemNodes.length;

  const items = [];
  for (const node of itemNodes) {
    const item = {};
    for (const [name, spec] of Object.entries(config.fields || {})) {
      let value = null;
      try {
        value = readField(doc, node, spec);
      } catch (err) {
        diagnostics.errors.push({ where: `field:${name}`, message: err.message });
      }
      const stat = diagnostics.fieldStats[name];
      if (value === null || value === undefined) stat.missing += 1;
      else if (value === '') stat.empty += 1;
      else stat.found += 1;
      item[name] = value === undefined ? null : value;
    }
    items.push(item);
  }

  if (config.embedded) mergeEmbedded(doc, config.embedded, items, diagnostics);

  return { items, diagnostics };
}

function readField(doc, itemNode, spec) {
  const target = spec.at === ':self' ? itemNode : doc.selectOne(spec.at, itemNode);
  if (!target) return null;
  let value;
  if (spec.attr) value = doc.attr(target, spec.attr);
  else value = doc.text(target);
  if (value === null || value === undefined) return null;
  return castValue(value, spec.cast);
}

function castValue(value, cast) {
  if (!cast || cast === 'string') return typeof value === 'string' ? value.trim() : value;
  if (cast === 'number') {
    const cleaned = String(value).replace(/[^0-9.\-]/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return null;
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : null;
  }
  if (cast === 'integer') {
    const num = castValue(value, 'number');
    return num === null ? null : Math.trunc(num);
  }
  if (cast === 'boolean') return /^(true|yes|1)$/i.test(String(value).trim());
  return value;
}

function mergeEmbedded(doc, embedded, items, diagnostics) {
  const report = {
    at: embedded.at,
    scriptFound: false,
    parsed: false,
    arrayPath: embedded.arrayPath || null,
    arrayFound: false,
    recordCount: 0,
    joined: 0,
    keyMisses: {},
  };
  diagnostics.embedded = report;

  for (const outField of Object.keys(embedded.fields || {})) {
    report.keyMisses[outField] = 0;
    if (!diagnostics.fieldStats[outField]) {
      diagnostics.fieldStats[outField] = { found: 0, missing: 0, empty: 0 };
    }
  }

  let payload = null;
  try {
    report.scriptFound = !!doc.selectOne(embedded.at);
    payload = doc.json(embedded.at);
    report.parsed = payload !== null;
  } catch (err) {
    diagnostics.errors.push({ where: 'embedded-json', message: err.message });
  }

  const records = payload === null ? null : getPath(payload, embedded.arrayPath);
  if (!Array.isArray(records)) {
    for (const item of items) {
      for (const outField of Object.keys(embedded.fields || {})) {
        item[outField] = null;
        diagnostics.fieldStats[outField].missing += 1;
        report.keyMisses[outField] += 1;
      }
    }
    return;
  }

  report.arrayFound = true;
  report.recordCount = records.length;

  const joinOn = embedded.joinOn || {};
  const index = new Map();
  for (const record of records) {
    if (record && typeof record === 'object' && joinOn.jsonKey in record) {
      index.set(String(record[joinOn.jsonKey]), record);
    }
  }

  for (const item of items) {
    const key = joinOn.itemField ? item[joinOn.itemField] : null;
    const record = key === null || key === undefined ? undefined : index.get(String(key));
    if (record) report.joined += 1;
    for (const [outField, jsonKey] of Object.entries(embedded.fields || {})) {
      const value = record ? getPath(record, jsonKey) : undefined;
      if (value === undefined || value === null) {
        item[outField] = null;
        diagnostics.fieldStats[outField].missing += 1;
        report.keyMisses[outField] += 1;
      } else {
        item[outField] = value;
        diagnostics.fieldStats[outField].found += 1;
      }
    }
  }
}

export function getPath(object, path) {
  if (!path) return object;
  let cur = object;
  for (const key of String(path).split('.')) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[key];
  }
  return cur;
}

/**
 * Recognise anti-bot / error pages BEFORE selector failures, so the repair loop does not
 * try to "fix" selectors against a Cloudflare interstitial. Ordering matters: a block page
 * also produces zero item matches, and mis-classifying it burns repair attempts.
 */
export function detectBlock(doc, config, ctx = {}) {
  const signals = config.blockSignals || {};
  const status = ctx.statusCode;
  if (typeof status === 'number' && (status === 401 || status === 403 || status === 429 || status >= 500)) {
    return { blocked: true, reason: `http-status:${status}` };
  }
  for (const selector of signals.selectors || []) {
    try {
      if (doc.selectOne(selector)) return { blocked: true, reason: `selector:${selector}` };
    } catch { /* an unparseable block selector must never mask the real result */ }
  }
  if ((signals.textPatterns || []).length) {
    const haystack = String(doc.html || '').toLowerCase();
    for (const pattern of signals.textPatterns) {
      if (haystack.includes(String(pattern).toLowerCase())) {
        return { blocked: true, reason: `text:${pattern}` };
      }
    }
  }
  return { blocked: false, reason: null };
}

/**
 * Recognise a page that legitimately has zero records ("no roles match your search").
 * Distinguishing this from SELECTOR_MISS is what stops the repair loop from chasing
 * phantom breakages every time a customer runs a narrow query — the single most likely
 * source of false-positive repairs at portfolio scale.
 */
export function detectEmptyState(doc, config) {
  const signals = config.emptyState || {};
  for (const selector of signals.selectors || []) {
    try {
      if (doc.selectOne(selector)) return { detected: true, reason: `selector:${selector}` };
    } catch { /* ignore unparseable empty-state selector */ }
  }
  if ((signals.textPatterns || []).length) {
    const haystack = String(doc.html || '').toLowerCase();
    for (const pattern of signals.textPatterns) {
      if (haystack.includes(String(pattern).toLowerCase())) {
        return { detected: true, reason: `text:${pattern}` };
      }
    }
  }
  return { detected: false, reason: null };
}
