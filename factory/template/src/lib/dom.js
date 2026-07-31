/**
 * Production document adapters — the in-container half of the interface documented in
 * /factory/lib/dom-adapter.js. The offline harness supplies its own minidom-backed
 * implementation of the exact same interface, which is why one extractor file serves both.
 *
 * IMPORTANT: only src/main.js imports this file. Extractors must never import it, because
 * it pulls in `cheerio` / Playwright, which the offline harness does not have.
 */

/**
 * Adapter over a Cheerio root ($ from CheerioCrawler's requestHandler).
 * @param {import('cheerio').CheerioAPI} $
 * @param {string} html raw body (block detection reads it)
 */
export function createCheerioDoc($, html) {
  const rootNode = $.root();
  const nodesOf = (selection) => selection.toArray();
  return {
    root: rootNode,
    html: html || $.html(),
    engine: 'cheerio',
    selectAll(selector, within) {
      return nodesOf(within ? $(within).find(selector) : $(selector));
    },
    selectOne(selector, within) {
      return this.selectAll(selector, within)[0] || null;
    },
    matches(node, selector) { return $(node).is(selector); },
    text(node) { return $(node).text().replace(/\s+/g, ' ').trim(); },
    rawText(node) { return $(node).text(); },
    attr(node, name) {
      const value = $(node).attr(name);
      return value === undefined ? null : value;
    },
    attrs(node) { return { ...($(node).attr() || {}) }; },
    json(selector) {
      const node = this.selectOne(selector);
      if (!node) return null;
      try { return JSON.parse($(node).text()); } catch { return null; }
    },
  };
}

/**
 * Adapter over a live Playwright page. Every call crosses the CDP boundary, so browser
 * actors should prefer snapshotting the HTML and using createCheerioDoc; this exists for
 * pages whose content only materializes after interaction.
 *
 * NOTE: this adapter is async — extractors that must run against it should be awaited by
 * the orchestrator. The engine in extract-engine.js is synchronous by design, so the
 * supported browser pattern is: interact -> page.content() -> cheerio.load -> engine.
 * Use this adapter only for bespoke probing, not for the standard extraction path.
 */
export function createPlaywrightProbe(page) {
  return {
    engine: 'playwright-probe',
    async count(selector) { return page.locator(selector).count(); },
    async text(selector) {
      const value = await page.locator(selector).first().textContent();
      return (value || '').replace(/\s+/g, ' ').trim();
    },
    async attr(selector, name) { return page.locator(selector).first().getAttribute(name); },
    async html() { return page.content(); },
  };
}
