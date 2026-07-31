/**
 * ORCHESTRATION — Apify SDK v3 + Crawlee entry point.
 *
 * This file owns everything that is NOT target-specific: input validation, crawl setup,
 * proxying, concurrency, pagination, retries, error records, run stats. Target-specific
 * knowledge lives in src/extractors/*.js. Auto-repair never touches this file.
 *
 * This module imports `apify` and `crawlee`, so it only runs inside the actor container
 * (or after `npm install`). The offline harness deliberately never loads it — it imports
 * the extractor directly. See /factory/harness/README.md.
 */

import { Actor, log } from 'apify';
import { CheerioCrawler, Dataset } from 'crawlee';
import { load as loadHtml } from 'cheerio';

import { createCheerioDoc } from './lib/dom.js';
import { extract, SCHEMA, META, CONFIG } from './extractors/listing.js';

await Actor.init();

// --- 1. Input validation -----------------------------------------------------------
// .actor/input_schema.json is the first line of defence, but it does not enforce
// cross-field rules or sane ceilings, so we re-validate and fail loudly and early.
const rawInput = (await Actor.getInput()) || {};
const input = validateInput(rawInput);

function validateInput(raw) {
  const errors = [];

  const startUrls = (raw.startUrls || [])
    .map((entry) => (typeof entry === 'string' ? { url: entry } : entry))
    .filter((entry) => entry && typeof entry.url === 'string');
  if (!startUrls.length) errors.push('startUrls must contain at least one URL');
  for (const entry of startUrls) {
    if (!/^https?:\/\//i.test(entry.url)) errors.push(`startUrls: not an http(s) URL: ${entry.url}`);
  }

  const maxResults = raw.maxResults === undefined ? 100 : Number(raw.maxResults);
  if (!Number.isFinite(maxResults) || maxResults < 1 || maxResults > 100000) {
    errors.push('maxResults must be a number between 1 and 100000');
  }

  const maxRequestsPerCrawl = raw.maxRequestsPerCrawl === undefined
    ? Math.max(10, Math.ceil(maxResults / 10) + 10)
    : Number(raw.maxRequestsPerCrawl);
  if (!Number.isFinite(maxRequestsPerCrawl) || maxRequestsPerCrawl < 1) {
    errors.push('maxRequestsPerCrawl must be a positive number');
  }

  if (errors.length) {
    throw new Error(`Invalid input:\n  - ${errors.join('\n  - ')}`);
  }

  return {
    startUrls,
    maxResults,
    maxRequestsPerCrawl,
    proxyConfiguration: raw.proxyConfiguration,
    includeStats: raw.includeStats !== false,
  };
}

// --- 2. Run state ------------------------------------------------------------------
const stats = {
  actor: META.slug,
  startedAt: new Date().toISOString(),
  pagesOk: 0,
  pagesFailed: 0,
  pagesBlocked: 0,
  itemsPushed: 0,
  itemsRejected: 0,
  fieldMisses: {},
  errorSignatures: {},
};

const seenIds = new Set();
const proxyConfiguration = await Actor.createProxyConfiguration(input.proxyConfiguration);

// --- 3. Crawl ----------------------------------------------------------------------
const crawler = new CheerioCrawler({
  proxyConfiguration,
  maxRequestsPerCrawl: input.maxRequestsPerCrawl,
  maxConcurrency: 10,
  requestHandlerTimeoutSecs: 60,
  // Let the handler see block pages instead of Crawlee retrying them silently, so the
  // failure signature that reaches our monitor is HTTP_BLOCK rather than a generic timeout.
  additionalMimeTypes: ['text/plain'],

  async requestHandler({ request, body, response, $ }) {
    if (stats.itemsPushed >= input.maxResults) return;

    const html = typeof body === 'string' ? body : body.toString('utf8');
    const doc = createCheerioDoc($ || loadHtml(html), html);
    const ctx = {
      url: request.loadedUrl || request.url,
      statusCode: response?.statusCode ?? null,
      scrapedAt: new Date().toISOString(),
    };

    const { items, diagnostics } = extract(doc, ctx);

    if (diagnostics.block.blocked) {
      stats.pagesBlocked += 1;
      bump(stats.errorSignatures, 'HTTP_BLOCK');
      await pushError('HTTP_BLOCK', request.url, diagnostics.block.reason, diagnostics);
      throw new Error(`Blocked page (${diagnostics.block.reason}) — retrying with a new session`);
    }

    if (diagnostics.emptyState.detected) {
      // A legitimate zero-result page. Not a failure — do NOT emit an error record, or the
      // monitor will open repair tickets every time a customer runs a narrow query.
      stats.pagesOk += 1;
      log.info(`Empty result page (${diagnostics.emptyState.reason}) — ${request.url}`);
      return;
    }

    if (!items.length) {
      stats.pagesFailed += 1;
      const signature = diagnostics.itemNodesFound === 0 ? 'SELECTOR_MISS' : 'EMPTY_RESULT';
      bump(stats.errorSignatures, signature);
      await pushError(signature, request.url, `item selector "${CONFIG.item}" produced no records`, diagnostics);
      log.warning(`${signature} on ${request.url}`);
      return;
    }

    stats.pagesOk += 1;
    for (const [field, stat] of Object.entries(diagnostics.fieldStats)) {
      if (stat.missing) stats.fieldMisses[field] = (stats.fieldMisses[field] || 0) + stat.missing;
    }

    for (const item of items) {
      if (stats.itemsPushed >= input.maxResults) break;
      const problems = validateAgainstSchema(item);
      if (problems.length) {
        stats.itemsRejected += 1;
        bump(stats.errorSignatures, 'SCHEMA_DRIFT');
        log.warning(`SCHEMA_DRIFT: ${problems.join('; ')}`);
        continue;
      }
      const dedupeKey = item.url || item.itemId;
      if (dedupeKey && seenIds.has(dedupeKey)) continue;
      if (dedupeKey) seenIds.add(dedupeKey);
      await Dataset.pushData(item);
      stats.itemsPushed += 1;
    }

    // Pagination: enqueue the next page only while we still need results.
    if (stats.itemsPushed < input.maxResults) {
      await crawler.addRequests(
        doc.selectAll('a[rel="next"], a.next-page')
          .map((node) => doc.attr(node, 'href'))
          .filter(Boolean)
          .map((href) => ({ url: new URL(href, ctx.url).toString() })),
      );
    }
  },

  async failedRequestHandler({ request }, error) {
    stats.pagesFailed += 1;
    bump(stats.errorSignatures, 'REQUEST_FAILED');
    log.error(`Request failed after retries: ${request.url} — ${error?.message}`);
    await pushError('REQUEST_FAILED', request.url, error?.message || 'unknown', null);
  },
});

function bump(counter, key) { counter[key] = (counter[key] || 0) + 1; }

function validateAgainstSchema(item) {
  const problems = [];
  for (const [field, spec] of Object.entries(SCHEMA)) {
    const value = item[field];
    if (spec.required && (value === null || value === undefined || value === '')) {
      problems.push(`missing required field "${field}"`);
      continue;
    }
    if (value === null || value === undefined) continue;
    if (spec.type === 'number' && typeof value !== 'number') problems.push(`"${field}" is not a number`);
    if (spec.type === 'string' && typeof value !== 'string') problems.push(`"${field}" is not a string`);
  }
  return problems;
}

/**
 * Graceful failure: a structured record in the dataset, not a stack trace in the log.
 * Users can filter these out with `?filter=`, and the factory's monitor reads them to
 * decide whether to open a repair ticket. `#error` prefixed keys are Apify convention
 * for records consumers should ignore.
 */
async function pushError(signature, url, detail, diagnostics) {
  await Dataset.pushData({
    '#error': true,
    '#signature': signature,
    '#url': url,
    '#detail': detail,
    '#actor': META.slug,
    '#at': new Date().toISOString(),
    '#diagnostics': diagnostics
      ? {
        itemNodesFound: diagnostics.itemNodesFound,
        itemSelector: diagnostics.itemSelector,
        fieldStats: diagnostics.fieldStats,
        statusCode: diagnostics.statusCode,
      }
      : null,
  });
}

try {
  await crawler.run(input.startUrls);
} finally {
  stats.finishedAt = new Date().toISOString();
  stats.durationMs = Date.parse(stats.finishedAt) - Date.parse(stats.startedAt);
  // The run-stats record is the input to the monitor + auto-repair loop. Emitting it into
  // the dataset (rather than only the log) is what makes breakage machine-detectable.
  if (input.includeStats) await Dataset.pushData({ '#runStats': true, ...stats });
  await Actor.setValue('RUN_STATS', stats);
  log.info('Run stats', stats);
}

await Actor.exit();
