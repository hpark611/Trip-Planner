/**
 * diagnose.js — stage 2 of the repair loop (detect -> DIAGNOSE -> patch -> verify -> report).
 *
 * Produces a structured, patcher-agnostic diagnosis by diffing the broken page against the
 * last-known-good page. It never edits anything; it only proposes candidates. Both the
 * heuristic patcher and the LLM patcher consume the same diagnosis object, which is what
 * lets us swap them without touching the loop.
 *
 * THE KEY INSIGHT
 * We do not have to infer intent from markup. We have the last-known-good *output* — the
 * fixture's ground-truth records. Those values still exist on the broken page, just under
 * different class names, tags or JSON keys. So the diagnosis is a value-matching problem,
 * not a semantic one: find where each known value moved to, then describe a selector that
 * addresses it. That is deterministic, verifiable, and it is why a heuristic patcher can
 * genuinely fix the common breakage classes without an LLM.
 *
 * Where the heuristic runs out is where the LLM patcher earns its cost:
 *   - the values themselves changed (new listings, reformatted numbers, new units)
 *   - the record set moved behind pagination / an XHR endpoint
 *   - one field split into two, or two merged into one
 * Those cases are recorded as `unresolved` so the loop can escalate rather than guess.
 */

import { createDoc } from '../lib/dom-adapter.js';
import { elements, classListOf, textOf, ancestors } from '../lib/minidom.js';

/**
 * @param {object} args
 * @param {string} args.slug
 * @param {string} args.signature       failure signature from the harness
 * @param {string} args.goodHtml        last-known-good page
 * @param {string} args.brokenHtml      currently failing page
 * @param {object} args.config          the extractor's current CONFIG
 * @param {object[]} args.knownGoodItems ground-truth records from the good fixture
 * @param {object} [args.ctx]           { url } — needed to compare absolutized URLs
 * @returns {object} diagnosis
 */
export function diagnose({ slug, signature, goodHtml, brokenHtml, config, knownGoodItems, ctx = {} }) {
  const goodDoc = createDoc(goodHtml);
  const brokenDoc = createDoc(brokenHtml);

  const diagnosis = {
    actor_slug: slug,
    signature,
    generated_at: new Date().toISOString(),
    dom_delta: domDelta(goodDoc, brokenDoc),
    item_candidates: [],
    field_candidates: {},
    embedded_candidates: null,
    unresolved: [],
    notes: [],
  };

  if (!Array.isArray(knownGoodItems) || knownGoodItems.length === 0) {
    diagnosis.unresolved.push('no known-good records available; value-matching diagnosis impossible');
    return diagnosis;
  }

  // --- locate the item containers on the broken page -------------------------------
  const anchor = findAnchorField(config, knownGoodItems);
  if (!anchor) {
    diagnosis.unresolved.push('no field with distinct values across records; cannot anchor item containers');
    return diagnosis;
  }
  diagnosis.notes.push(`anchored on field "${anchor.field}" (${anchor.mode})`);

  const anchorNodes = knownGoodItems.map((item) => locateValue(brokenDoc, item[anchor.field], anchor, ctx, 'deepest'));
  const foundAnchors = anchorNodes.filter(Boolean);
  if (foundAnchors.length < knownGoodItems.length) {
    diagnosis.unresolved.push(
      `anchor field "${anchor.field}": located ${foundAnchors.length}/${knownGoodItems.length} known values on the broken page`
      + ' — the data itself may have changed, not just the markup (escalate to the LLM patcher)',
    );
    if (foundAnchors.length === 0) return diagnosis;
  }

  const itemRoots = foundAnchors.map((node) => itemRootFor(node, foundAnchors)).filter(Boolean);
  const uniqueRoots = dedupeNodes(itemRoots);
  if (uniqueRoots.length !== foundAnchors.length) {
    diagnosis.notes.push(`item-root inference collapsed ${foundAnchors.length} anchors into ${uniqueRoots.length} containers`);
  }
  // Two independent searches for the item selector, merged. The containment search is
  // precise when every record is wrapped identically; the partition search survives the
  // case where only SOME records gained a wrapper, which makes the inferred roots
  // heterogeneous and leaves them with no shared class. That case is common in the wild
  // (featured/sponsored rows get extra chrome) and was a measured failure mode of the
  // containment search alone on the generated corpus.
  const merged = new Map();
  for (const candidate of selectorCandidatesForSet(brokenDoc, uniqueRoots)) merged.set(candidate.selector, candidate);
  for (const candidate of partitionCandidates(brokenDoc, foundAnchors.map((hit) => hit.node))) {
    if (!merged.has(candidate.selector)) merged.set(candidate.selector, candidate);
  }
  diagnosis.item_candidates = [...merged.values()].sort((a, b) => b.confidence - a.confidence);
  if (!diagnosis.item_candidates.length) {
    diagnosis.unresolved.push('no selector addresses the inferred item containers exactly');
    return diagnosis;
  }

  // --- per-field candidates ---------------------------------------------------------
  // Derive fields against the containers the winning ITEM selector actually returns, not
  // against the raw inferred roots. Those two can differ (a partition candidate may select
  // the record element while containment inferred an inserted wrapper), and computing
  // fields against roots the patcher will never use produces phantom "no candidate" misses.
  const fieldRoots = brokenDoc.selectAll(diagnosis.item_candidates[0].selector);
  diagnosis.notes.push(`field candidates derived against "${diagnosis.item_candidates[0].selector}" (${fieldRoots.length} containers)`);

  for (const [field, spec] of Object.entries(config.fields || {})) {
    diagnosis.field_candidates[field] = fieldCandidates({
      brokenDoc, itemRoots: fieldRoots, field, spec, knownGoodItems, ctx, diagnosis,
    });
    if (!diagnosis.field_candidates[field].length) {
      diagnosis.unresolved.push(`field "${field}": no candidate located on the broken page`);
    }
  }

  // --- embedded JSON ----------------------------------------------------------------
  if (config.embedded) {
    diagnosis.embedded_candidates = embeddedCandidates(brokenDoc, config.embedded, knownGoodItems);
    if (!diagnosis.embedded_candidates) {
      diagnosis.unresolved.push('embedded JSON block: no candidate located on the broken page');
    }
  }

  return diagnosis;
}

// ---------------------------------------------------------------------------
// DOM delta — the human-readable half of the diagnosis
// ---------------------------------------------------------------------------

export function domDelta(goodDoc, brokenDoc) {
  const good = profile(goodDoc);
  const broken = profile(brokenDoc);

  const classesRemoved = diffKeys(good.classes, broken.classes);
  const classesAdded = diffKeys(broken.classes, good.classes);
  const attrsRemoved = diffKeys(good.attrs, broken.attrs);
  const attrsAdded = diffKeys(broken.attrs, good.attrs);
  const idsRemoved = diffKeys(good.ids, broken.ids);
  const idsAdded = diffKeys(broken.ids, good.ids);

  return {
    element_count: { good: good.count, broken: broken.count, delta: broken.count - good.count },
    max_depth: { good: good.maxDepth, broken: broken.maxDepth, delta: broken.maxDepth - good.maxDepth },
    classes_removed: classesRemoved,
    classes_added: classesAdded,
    attrs_removed: attrsRemoved,
    attrs_added: attrsAdded,
    ids_removed: idsRemoved,
    ids_added: idsAdded,
    class_rename_candidates: pairByFrequency(good.classes, broken.classes, classesRemoved, classesAdded),
    attr_rename_candidates: pairByFrequency(good.attrs, broken.attrs, attrsRemoved, attrsAdded),
  };
}

function profile(doc) {
  const classes = new Map();
  const attrs = new Map();
  const ids = new Map();
  let maxDepth = 0;
  const all = elements(doc.root);
  for (const node of all) {
    const depth = ancestors(node).length;
    if (depth > maxDepth) maxDepth = depth;
    for (const cls of classListOf(node)) bumpMap(classes, cls, node.tag);
    for (const name of Object.keys(node.attrs || {})) {
      if (name === 'class') continue;
      bumpMap(attrs, name, node.tag);
      if (name === 'id') bumpMap(ids, node.attrs.id, node.tag);
    }
  }
  return { classes, attrs, ids, count: all.length, maxDepth };
}

function bumpMap(map, key, tag) {
  if (!map.has(key)) map.set(key, { count: 0, tags: new Set() });
  const entry = map.get(key);
  entry.count += 1;
  entry.tags.add(tag);
}

function diffKeys(a, b) {
  return [...a.keys()].filter((k) => !b.has(k)).map((k) => ({ name: k, count: a.get(k).count, tags: [...a.get(k).tags] }));
}

/**
 * Pair disappeared names with appeared names by identical occurrence count. Occurrence
 * count is a surprisingly strong signal for a pure rename: a site that renames .job-card
 * to .posting-card keeps rendering exactly as many of them.
 */
function pairByFrequency(goodMap, brokenMap, removed, added) {
  const pairs = [];
  for (const from of removed) {
    for (const to of added) {
      if (from.count !== to.count) continue;
      const sameTags = from.tags.length === to.tags.length && from.tags.every((t) => to.tags.includes(t));
      const ambiguity = added.filter((cand) => cand.count === from.count).length;
      pairs.push({
        from: from.name,
        to: to.name,
        count: from.count,
        same_tags: sameTags,
        confidence: Number((0.55 + (sameTags ? 0.25 : 0) + (ambiguity === 1 ? 0.2 : 0.2 / ambiguity)).toFixed(2)),
        evidence: `both occur ${from.count}x; tags ${from.tags.join('/')} -> ${to.tags.join('/')}`,
      });
    }
  }
  return pairs.sort((a, b) => b.confidence - a.confidence);
}

// ---------------------------------------------------------------------------
// Value location
// ---------------------------------------------------------------------------

function findAnchorField(config, items) {
  const fields = Object.entries(config.fields || {});
  const ranked = [...fields].sort((a, b) => Number(!!b[1].required) - Number(!!a[1].required));
  for (const [field, spec] of ranked) {
    const values = items.map((item) => item[field]);
    if (values.some((v) => v === null || v === undefined || v === '')) continue;
    if (new Set(values.map(String)).size !== values.length) continue; // must be distinct
    return { field, spec, mode: spec.attr ? 'attribute' : 'text' };
  }
  return null;
}

/**
 * Find the node carrying `value` on the broken page.
 * @param {'deepest'|'shallowest'} preference
 */
function locateValue(doc, value, anchor, ctx, preference, within) {
  if (value === null || value === undefined) return null;
  const scope = within || doc.root;
  const all = elements(scope);
  const hits = [];
  for (const node of all) {
    if (anchor.spec && anchor.spec.attr) {
      for (const [name, attrValue] of Object.entries(node.attrs || {})) {
        if (name === 'class') continue;
        if (valuesMatch(attrValue, value, ctx)) hits.push({ node, attr: name });
      }
    }
    if (!anchor.spec || !anchor.spec.attr) {
      if (valuesMatch(textOf(node), value, ctx)) hits.push({ node, attr: null });
    }
  }
  if (!hits.length) return null;

  // "deepest" isolates one node per record; "shallowest" yields the most stable selector.
  const withDepth = hits.map((hit) => ({ ...hit, depth: ancestors(hit.node).length }));
  withDepth.sort((a, b) => (preference === 'deepest' ? b.depth - a.depth : a.depth - b.depth));
  return withDepth[0];
}

/** Locate any node in `scope` whose text OR any attribute carries `value`. */
function locateAnyValue(doc, value, ctx, scope, preference) {
  const textHit = locateValue(doc, value, { spec: { text: true } }, ctx, preference, scope);
  const attrHit = locateValue(doc, value, { spec: { attr: '*' } }, ctx, preference, scope);
  if (textHit && attrHit) return preference === 'shallowest'
    ? (textHit.depth <= attrHit.depth ? textHit : attrHit)
    : (textHit.depth >= attrHit.depth ? textHit : attrHit);
  return textHit || attrHit;
}

export function valuesMatch(candidate, expected, ctx = {}) {
  if (candidate === null || candidate === undefined) return false;
  const c = String(candidate).trim();
  const e = String(expected).trim();
  if (c === e) return true;
  if (typeof expected === 'number') {
    const num = Number(c.replace(/[^0-9.\-]/g, ''));
    if (Number.isFinite(num) && num === expected) return true;
  }
  if (/^https?:\/\//i.test(e) && ctx.url && c && !/^https?:\/\//i.test(c)) {
    try { if (new URL(c, ctx.url).toString() === e) return true; } catch { /* not a URL */ }
  }
  return false;
}

/**
 * The item container is the lowest ancestor that holds exactly one anchor while its own
 * parent holds more than one. That definition is immune to inserted wrapper divs, which is
 * the single most common structural mutation a redesign produces.
 */
function itemRootFor(anchorHit, allAnchorHits) {
  const anchorNodes = allAnchorHits.map((hit) => hit.node);
  let current = anchorHit.node;
  for (const ancestor of ancestors(anchorHit.node)) {
    const contained = anchorNodes.filter((node) => containsNode(ancestor, node)).length;
    if (contained > 1) return current;
    current = ancestor;
  }
  return current;
}

function containsNode(ancestor, node) {
  let cur = node;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

function dedupeNodes(nodes) {
  const out = [];
  for (const node of nodes) if (!out.includes(node)) out.push(node);
  return out;
}

// ---------------------------------------------------------------------------
// Selector synthesis
// ---------------------------------------------------------------------------

/**
 * Propose selectors that address exactly `targets` document-wide, cheapest and most
 * resilient first. Class-only selectors are preferred over tag-qualified ones because
 * tag swaps (article -> div) are a common cosmetic redesign artifact.
 */
export function selectorCandidatesForSet(doc, targets) {
  if (!targets.length) return [];
  const shared = sharedClasses(targets);
  const tags = new Set(targets.map((node) => node.tag));
  const tag = tags.size === 1 ? [...tags][0] : null;
  const proposals = [];

  for (const cls of shared) proposals.push({ selector: `.${cls}`, method: 'shared-class' });
  if (tag) for (const cls of shared) proposals.push({ selector: `${tag}.${cls}`, method: 'tag+class' });
  for (const attr of sharedAttrNames(targets)) {
    if (attr === 'class' || attr === 'id') continue;
    proposals.push({ selector: `[${attr}]`, method: 'shared-attribute' });
    if (tag) proposals.push({ selector: `${tag}[${attr}]`, method: 'tag+attribute' });
  }
  if (tag) proposals.push({ selector: tag, method: 'tag-only' });

  const valid = [];
  const seen = new Set();
  for (const proposal of proposals) {
    if (seen.has(proposal.selector)) continue;
    seen.add(proposal.selector);
    let matched;
    try { matched = doc.selectAll(proposal.selector); } catch { continue; }
    if (matched.length !== targets.length) continue;
    if (!targets.every((node) => matched.includes(node))) continue;
    valid.push({
      ...proposal,
      confidence: proposal.method === 'shared-class' ? 0.95
        : proposal.method === 'tag+class' ? 0.9
          : proposal.method.includes('attribute') ? 0.75 : 0.4,
      evidence: `matches exactly the ${targets.length} inferred containers`,
    });
  }
  return valid.sort((a, b) => b.confidence - a.confidence);
}

/**
 * Find selectors that PARTITION the anchors: the selector's match set has one element per
 * anchor, and each anchor sits inside exactly one of them. This does not require the item
 * containers to be structurally uniform, only that some class/tag/attribute still marks
 * them — which is usually true even after a partial redesign.
 */
export function partitionCandidates(doc, anchorNodes) {
  if (!anchorNodes.length) return [];
  const pool = new Set();
  for (const anchor of anchorNodes) {
    // The anchor node itself must be in the pool: when the anchor is an attribute on the
    // record container (the common `data-*-id` case), the item root IS the anchor.
    for (const ancestor of [anchor, ...ancestors(anchor)]) {
      for (const cls of classListOf(ancestor)) pool.add(`.${cls}`);
      for (const name of Object.keys(ancestor.attrs || {})) {
        if (name !== 'class' && name !== 'id') pool.add(`[${name}]`);
      }
      pool.add(ancestor.tag);
    }
  }

  const out = [];
  for (const selector of pool) {
    let matched;
    try { matched = doc.selectAll(selector); } catch { continue; }
    if (matched.length !== anchorNodes.length) continue;
    const owners = anchorNodes.map((anchor) => matched.filter((node) => containsNode(node, anchor)));
    if (!owners.every((list) => list.length === 1)) continue;
    if (new Set(owners.map((list) => list[0])).size !== anchorNodes.length) continue;
    out.push({
      selector,
      method: 'anchor-partition',
      confidence: selector.startsWith('.') ? 0.85 : selector.startsWith('[') ? 0.7 : 0.35,
      evidence: `matches ${matched.length} elements, each containing exactly one known record`,
    });
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}

function sharedClasses(nodes) {
  if (!nodes.length) return [];
  let shared = classListOf(nodes[0]);
  for (const node of nodes.slice(1)) {
    const classes = classListOf(node);
    shared = shared.filter((cls) => classes.includes(cls));
  }
  return shared;
}

function sharedAttrNames(nodes) {
  if (!nodes.length) return [];
  let shared = Object.keys(nodes[0].attrs || {});
  for (const node of nodes.slice(1)) {
    const names = Object.keys(node.attrs || {});
    shared = shared.filter((name) => names.includes(name));
  }
  return shared;
}

// ---------------------------------------------------------------------------
// Field candidates
// ---------------------------------------------------------------------------

function fieldCandidates({ brokenDoc, itemRoots, field, spec, knownGoodItems, ctx }) {
  const usable = knownGoodItems.slice(0, itemRoots.length);

  // Case 1: the value lives on the item container itself (`at: ':self'`).
  const selfCandidates = [];
  const selfAttrs = new Map();
  usable.forEach((item, i) => {
    const root = itemRoots[i];
    const value = item[field];
    if (value === null || value === undefined || !root) return;
    for (const [name, attrValue] of Object.entries(root.attrs || {})) {
      if (valuesMatch(attrValue, value, ctx)) selfAttrs.set(name, (selfAttrs.get(name) || 0) + 1);
    }
  });
  for (const [name, count] of selfAttrs) {
    if (count === usable.filter((item) => item[field] !== null && item[field] !== undefined).length && count > 0) {
      selfCandidates.push({
        at: ':self',
        attr: name,
        method: 'self-attribute-value-match',
        confidence: 0.95,
        evidence: `attribute "${name}" on the item container carries the known value for all ${count} records`,
      });
    }
  }

  // Case 2: the value lives in a descendant.
  // Search at BOTH depths and merge. "shallowest" yields the most stable selector when the
  // markup is uniform; "deepest" is the actual value carrier and is what survives when a
  // wrapper was inserted around only some records — in that case the shallowest hits are a
  // mix of wrappers and original elements with no shared class, and yield no selector at
  // all. Measured failure mode on the generated corpus, not a hypothetical.
  const descendantCandidates = [];
  const seenSelectors = new Set();

  for (const preference of ['shallowest', 'deepest']) {
    const perItemHits = usable.map((item, i) => {
      const root = itemRoots[i];
      const value = item[field];
      if (value === null || value === undefined || value === '' || !root) return null;
      return locateAnyValue(brokenDoc, value, ctx, root, preference);
    });

    const hits = perItemHits.filter(Boolean);
    if (!hits.length) continue;

    const nodes = hits.map((hit) => hit.node);
    const attrNames = new Set(hits.map((hit) => hit.attr).filter(Boolean));
    const isAttrField = attrNames.size === 1 && hits.every((hit) => hit.attr);
    for (const proposal of selectorCandidatesForSet(brokenDoc, dedupeNodes(nodes))) {
      if (seenSelectors.has(proposal.selector)) continue;
      seenSelectors.add(proposal.selector);
      const candidate = {
        at: proposal.selector,
        method: `descendant-value-match:${preference}:${proposal.method}`,
        confidence: Number((proposal.confidence * (hits.length / Math.max(1, usable.length))).toFixed(2)),
        evidence: `${hits.length}/${usable.length} known values located; ${proposal.evidence}`,
      };
      if (isAttrField) candidate.attr = [...attrNames][0];
      else candidate.text = true;
      if (spec.cast) candidate.cast = spec.cast;
      descendantCandidates.push(candidate);
    }
  }

  const all = [...selfCandidates, ...descendantCandidates];
  for (const candidate of all) if (spec.required) candidate.required = true;
  return all.sort((a, b) => b.confidence - a.confidence);
}

// ---------------------------------------------------------------------------
// Embedded JSON candidates
// ---------------------------------------------------------------------------

function embeddedCandidates(brokenDoc, embedded, knownGoodItems) {
  const scripts = brokenDoc.selectAll('script');
  const joinField = (embedded.joinOn || {}).itemField;
  const wantedJoinValues = knownGoodItems.map((item) => (joinField ? item[joinField] : null)).filter((v) => v != null);

  for (const script of scripts) {
    let payload;
    try { payload = JSON.parse(brokenDoc.rawText(script)); } catch { continue; }
    if (!payload || typeof payload !== 'object') continue;

    for (const { path, array } of findObjectArrays(payload)) {
      const joinKey = findJoinKey(array, wantedJoinValues);
      if (!joinKey && wantedJoinValues.length) continue;

      const index = new Map();
      if (joinKey) for (const record of array) index.set(String(record[joinKey]), record);

      const fieldMap = {};
      const misses = [];
      for (const [outField] of Object.entries(embedded.fields || {})) {
        const key = findKeyByValues(index, knownGoodItems, joinField, outField);
        if (key) fieldMap[outField] = key;
        else misses.push(outField);
      }

      return {
        at: scriptSelectorFor(brokenDoc, script),
        arrayPath: path,
        joinOn: { itemField: joinField, jsonKey: joinKey },
        fields: fieldMap,
        unmapped_fields: misses,
        record_count: array.length,
        confidence: misses.length === 0 ? 0.95 : Number((0.5 + 0.4 * (Object.keys(fieldMap).length / Math.max(1, Object.keys(embedded.fields || {}).length))).toFixed(2)),
        evidence: `array at "${path}" (${array.length} records) joins on "${joinKey}"; mapped ${Object.keys(fieldMap).length}/${Object.keys(embedded.fields || {}).length} fields by value`,
      };
    }
  }
  return null;
}

function scriptSelectorFor(doc, script) {
  const id = doc.attr(script, 'id');
  if (id) {
    const selector = `script#${id}`;
    try { if (doc.selectAll(selector).length === 1) return selector; } catch { /* fall through */ }
  }
  const type = doc.attr(script, 'type');
  if (type) {
    const selector = `script[type="${type}"]`;
    if (doc.selectAll(selector).length === 1) return selector;
  }
  return 'script';
}

function findObjectArrays(payload, path = '', depth = 0) {
  const out = [];
  if (depth > 4 || !payload || typeof payload !== 'object') return out;
  for (const [key, value] of Object.entries(payload)) {
    const nextPath = path ? `${path}.${key}` : key;
    if (Array.isArray(value) && value.length && value.every((v) => v && typeof v === 'object' && !Array.isArray(v))) {
      out.push({ path: nextPath, array: value });
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      out.push(...findObjectArrays(value, nextPath, depth + 1));
    }
  }
  return out;
}

function findJoinKey(array, wantedValues) {
  if (!wantedValues.length) return null;
  const keys = new Set();
  for (const record of array) for (const key of Object.keys(record)) keys.add(key);
  for (const key of keys) {
    const present = new Set(array.map((record) => String(record[key])));
    if (wantedValues.every((value) => present.has(String(value)))) return key;
  }
  return null;
}

/**
 * Find the JSON key that carries a given output field, by intersecting the set of keys
 * whose value matches the known-good value across every record. One record could match by
 * coincidence; five cannot.
 */
function findKeyByValues(index, knownGoodItems, joinField, outField) {
  let candidates = null;
  for (const item of knownGoodItems) {
    const expected = item[outField];
    if (expected === null || expected === undefined) continue;
    const record = index.get(String(item[joinField]));
    if (!record) continue;
    const matching = new Set(Object.keys(record).filter((key) => valuesMatch(record[key], expected)));
    candidates = candidates === null ? matching : new Set([...candidates].filter((key) => matching.has(key)));
    if (candidates.size === 0) return null;
  }
  if (!candidates || candidates.size === 0) return null;
  // Prefer a key whose name resembles the output field (snake/camel variants of the same word).
  const normalized = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const byName = [...candidates].find((key) => normalized(key) === normalized(outField));
  return byName || [...candidates][0];
}

export default diagnose;
