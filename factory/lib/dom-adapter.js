/**
 * The document-adapter interface — the single contract every extractor programs against.
 *
 * An extractor NEVER imports a parser. It receives a `doc` object with the methods below.
 * That is what lets one extractor file run in three places unchanged:
 *
 *   production actor  ->  createCheerioDoc(html)     (Cheerio, inside the Apify container)
 *   production actor  ->  createPlaywrightDoc(page)  (browser actors — see template/src/lib/dom.js)
 *   local harness     ->  createDoc(html)            (minidom, offline, zero deps)  <-- this file
 *
 * INTERFACE (all selector arguments are CSS strings):
 *   doc.selectAll(selector, within?) -> Node[]      descendants matching, document order
 *   doc.selectOne(selector, within?) -> Node|null
 *   doc.matches(node, selector)      -> boolean
 *   doc.text(node)                   -> string      whitespace-normalized, entity-decoded
 *   doc.attr(node, name)             -> string|null
 *   doc.json(selector)               -> any|null    parse the text of a <script> as JSON
 *   doc.root                         -> Node        document root
 *   doc.html                         -> string      original source (block detection uses it)
 *
 * `Node` is opaque to extractors: they only ever hand it back to doc.*.
 */

import {
  parse, querySelector, querySelectorAll, matches, textOf, rawTextOf, attrOf,
} from './minidom.js';

/**
 * Build a document adapter over an HTML string using minidom (offline, no deps).
 * @param {string} html
 * @returns {object} document adapter
 */
export function createDoc(html) {
  const root = parse(html);
  return {
    root,
    html: String(html == null ? '' : html),
    engine: 'minidom',
    selectAll(selector, within) { return querySelectorAll(within || root, selector); },
    selectOne(selector, within) { return querySelector(within || root, selector); },
    matches(node, selector) { return matches(node, selector); },
    text(node) { return textOf(node); },
    rawText(node) { return rawTextOf(node); },
    attr(node, name) { return attrOf(node, name); },
    attrs(node) { return node && node.attrs ? { ...node.attrs } : {}; },
    json(selector) {
      const node = querySelector(root, selector);
      if (!node) return null;
      try { return JSON.parse(rawTextOf(node)); } catch { return null; }
    },
  };
}

export default createDoc;
