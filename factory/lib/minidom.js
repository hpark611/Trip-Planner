/**
 * minidom — a dependency-free, forgiving HTML parser + CSS-selector subset engine.
 *
 * WHY THIS EXISTS
 * The factory's test harness and auto-repair loop must run with NO network and NO
 * node_modules (see /factory/NETWORK-PROBE.md). Actors in production parse HTML with
 * Cheerio/Playwright, but the harness cannot depend on those. minidom gives us a
 * good-enough DOM so the *same extractor source file* runs in both places through the
 * document-adapter interface in ./dom-adapter.js.
 *
 * SCOPE (deliberately small — this is a test fixture engine, not a browser):
 *   Parsing:   elements, attributes, text, comments, doctype, raw-text elements
 *              (script/style/textarea), void elements, mismatched-tag recovery.
 *   Selectors: comma groups, descendant (" ") and child (">") combinators,
 *              type, .class, #id, [attr], [attr=v], [attr^=v], [attr$=v], [attr*=v], "*".
 *   NOT supported: pseudo-classes, sibling combinators (+ ~), namespaces, :not().
 *   Fixtures are authored by us, so we control the blast radius of these limits.
 */

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr',
]);

const RAW_TEXT_ELEMENTS = new Set(['script', 'style', 'textarea']);

const ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  mdash: '—', ndash: '–', hellip: '…', middot: '·',
};

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

/**
 * Parse an HTML string into a document node.
 * @param {string} html
 * @returns {object} document node: { type:'element', tag:'#document', children:[] }
 */
export function parse(html) {
  const doc = { type: 'element', tag: '#document', attrs: {}, children: [], parent: null };
  const stack = [doc];
  const src = String(html == null ? '' : html);
  const n = src.length;
  let i = 0;

  const append = (node) => {
    const parent = stack[stack.length - 1];
    node.parent = parent;
    parent.children.push(node);
    return node;
  };

  while (i < n) {
    const lt = src.indexOf('<', i);
    if (lt === -1) {
      if (i < n) append({ type: 'text', value: src.slice(i), children: [] });
      break;
    }
    if (lt > i) append({ type: 'text', value: src.slice(i, lt), children: [] });

    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      append({ type: 'comment', value: src.slice(lt + 4, end === -1 ? n : end), children: [] });
      i = end === -1 ? n : end + 3;
      continue;
    }

    if (src.startsWith('<!', lt)) {
      const end = src.indexOf('>', lt);
      append({ type: 'doctype', value: src.slice(lt + 2, end === -1 ? n : end), children: [] });
      i = end === -1 ? n : end + 1;
      continue;
    }

    if (src.startsWith('</', lt)) {
      const end = src.indexOf('>', lt);
      const name = src.slice(lt + 2, end === -1 ? n : end).trim().toLowerCase();
      // Recovery: unwind to the nearest matching open tag; ignore strays.
      for (let k = stack.length - 1; k > 0; k -= 1) {
        if (stack[k].tag === name) { stack.length = k; break; }
      }
      i = end === -1 ? n : end + 1;
      continue;
    }

    const open = parseOpenTag(src, lt);
    if (!open) {                       // a bare "<" in text
      append({ type: 'text', value: '<', children: [] });
      i = lt + 1;
      continue;
    }

    const el = append({ type: 'element', tag: open.tag, attrs: open.attrs, children: [] });
    i = open.end;

    if (VOID_ELEMENTS.has(open.tag) || open.selfClosing) continue;

    if (RAW_TEXT_ELEMENTS.has(open.tag)) {
      const close = findRawTextClose(src, open.tag, i);
      const raw = src.slice(i, close.textEnd);
      if (raw) el.children.push({ type: 'text', value: raw, children: [], parent: el, raw: true });
      i = close.next;
      continue;
    }

    stack.push(el);
  }

  return doc;
}

function parseOpenTag(src, start) {
  const nameMatch = /^<([a-zA-Z][a-zA-Z0-9:_-]*)/.exec(src.slice(start, start + 64));
  if (!nameMatch) return null;
  const tag = nameMatch[1].toLowerCase();
  let i = start + nameMatch[0].length;
  const attrs = {};
  const n = src.length;
  let selfClosing = false;

  while (i < n) {
    while (i < n && /\s/.test(src[i])) i += 1;
    if (i >= n) break;
    if (src[i] === '>') { i += 1; break; }
    if (src[i] === '/' && src[i + 1] === '>') { selfClosing = true; i += 2; break; }
    if (src[i] === '/') { i += 1; continue; }

    let nameEnd = i;
    while (nameEnd < n && !/[\s=/>]/.test(src[nameEnd])) nameEnd += 1;
    const attrName = src.slice(i, nameEnd).toLowerCase();
    i = nameEnd;
    while (i < n && /\s/.test(src[i])) i += 1;

    let value = '';
    if (src[i] === '=') {
      i += 1;
      while (i < n && /\s/.test(src[i])) i += 1;
      const quote = src[i];
      if (quote === '"' || quote === "'") {
        const close = src.indexOf(quote, i + 1);
        value = src.slice(i + 1, close === -1 ? n : close);
        i = close === -1 ? n : close + 1;
      } else {
        let vEnd = i;
        while (vEnd < n && !/[\s>]/.test(src[vEnd])) vEnd += 1;
        value = src.slice(i, vEnd);
        i = vEnd;
      }
    }
    if (attrName) attrs[attrName] = decodeEntities(value);
  }

  return { tag, attrs, selfClosing, end: i };
}

function findRawTextClose(src, tag, from) {
  const lower = src.toLowerCase();
  const needle = `</${tag}`;
  const idx = lower.indexOf(needle, from);
  if (idx === -1) return { textEnd: src.length, next: src.length };
  const gt = src.indexOf('>', idx);
  return { textEnd: idx, next: gt === -1 ? src.length : gt + 1 };
}

// ---------------------------------------------------------------------------
// Traversal helpers
// ---------------------------------------------------------------------------

/** Depth-first walk over every node (including the root). */
export function walk(root, visit) {
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    visit(node);
    for (let i = node.children.length - 1; i >= 0; i -= 1) stack.push(node.children[i]);
  }
}

/** All element descendants of `root`, in document order (root excluded). */
export function elements(root) {
  const out = [];
  const visit = (node) => {
    for (const child of node.children) {
      if (child.type === 'element') { out.push(child); visit(child); }
    }
  };
  visit(root);
  return out;
}

/** Ancestor chain, nearest first, stopping before the #document node. */
export function ancestors(node) {
  const out = [];
  let cur = node.parent;
  while (cur && cur.type === 'element' && cur.tag !== '#document') { out.push(cur); cur = cur.parent; }
  return out;
}

export function classListOf(node) {
  if (!node || node.type !== 'element') return [];
  const raw = node.attrs && node.attrs.class;
  return raw ? String(raw).trim().split(/\s+/).filter(Boolean) : [];
}

export function attrOf(node, name) {
  if (!node || node.type !== 'element' || !node.attrs) return null;
  const value = node.attrs[String(name).toLowerCase()];
  return value === undefined ? null : value;
}

/** Concatenated, whitespace-normalized text of a subtree. */
export function textOf(node) {
  return normalizeText(rawTextOf(node));
}

export function rawTextOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.raw ? node.value : decodeEntities(node.value);
  if (node.type !== 'element') return '';
  let out = '';
  for (const child of node.children) out += rawTextOf(child);
  return out;
}

export function normalizeText(str) {
  return String(str == null ? '' : str)
    .replace(/ /g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function decodeEntities(str) {
  return String(str == null ? '' : str).replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (full, body) => {
    if (body[0] === '#') {
      const code = body[1] === 'x' || body[1] === 'X'
        ? parseInt(body.slice(2), 16)
        : parseInt(body.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    const key = body.toLowerCase();
    return Object.prototype.hasOwnProperty.call(ENTITIES, key) ? ENTITIES[key] : full;
  });
}

// ---------------------------------------------------------------------------
// Selector engine
// ---------------------------------------------------------------------------

const selectorCache = new Map();

export function compileSelector(selector) {
  const key = String(selector);
  if (selectorCache.has(key)) return selectorCache.get(key);
  const groups = key.split(',').map((part) => compileSequence(part.trim())).filter(Boolean);
  if (!groups.length) throw new Error(`minidom: unparseable selector ${JSON.stringify(selector)}`);
  selectorCache.set(key, groups);
  return groups;
}

function compileSequence(str) {
  const seq = [];
  let buffer = '';
  let pendingCombinator = null;
  let i = 0;

  const flush = () => {
    if (!buffer) return;
    seq.push({ combinator: seq.length === 0 ? null : (pendingCombinator || ' '), compound: parseCompound(buffer) });
    buffer = '';
    pendingCombinator = null;
  };

  while (i < str.length) {
    const ch = str[i];
    if (/\s/.test(ch)) {
      if (buffer) { flush(); pendingCombinator = ' '; }
      i += 1;
      continue;
    }
    if (ch === '>') {
      if (buffer) flush();
      pendingCombinator = '>';
      i += 1;
      continue;
    }
    if (ch === '[') {
      const close = str.indexOf(']', i);
      buffer += str.slice(i, close === -1 ? str.length : close + 1);
      i = close === -1 ? str.length : close + 1;
      continue;
    }
    buffer += ch;
    i += 1;
  }
  flush();
  return seq.length ? seq : null;
}

// Identifier subset we support. Anything else (pseudo-classes, functional notation,
// sibling combinators) must FAIL LOUDLY rather than silently match nothing: a selector the
// engine cannot evaluate has to surface as PARSE_ERROR so the repair loop rejects the patch
// that produced it, instead of being mistaken for an upstream SELECTOR_MISS.
const IDENT = /^([A-Za-z0-9_-]+)/;
const UNSUPPORTED = /^[:()+~^$!]/;

function parseCompound(str) {
  const compound = { tag: null, id: null, classes: [], attrs: [] };
  let i = 0;
  while (i < str.length) {
    const ch = str[i];
    if (UNSUPPORTED.test(str.slice(i))) {
      throw new Error(
        `minidom: unsupported selector syntax "${str[i]}" in "${str}". `
        + 'Supported: type, .class, #id, [attr], [attr=v], [attr^=v], [attr$=v], [attr*=v], '
        + 'descendant and ">" combinators. No pseudo-classes or functional notation.',
      );
    }
    if (ch === '#') {
      const m = IDENT.exec(str.slice(i + 1));
      if (!m) throw new Error(`minidom: bad id in selector "${str}"`);
      compound.id = m[1]; i += m[0].length + 1;
    } else if (ch === '.') {
      const m = IDENT.exec(str.slice(i + 1));
      if (!m) throw new Error(`minidom: bad class in selector "${str}"`);
      compound.classes.push(m[1]); i += m[0].length + 1;
    } else if (ch === '[') {
      const close = str.indexOf(']', i);
      compound.attrs.push(parseAttrPredicate(str.slice(i + 1, close === -1 ? str.length : close)));
      i = close === -1 ? str.length : close + 1;
    } else {
      const m = /^([*a-zA-Z][a-zA-Z0-9_-]*)/.exec(str.slice(i));
      if (!m) throw new Error(`minidom: unsupported selector token in "${str}"`);
      compound.tag = m[1].toLowerCase(); i += m[0].length;
    }
  }
  return compound;
}

function parseAttrPredicate(body) {
  const m = /^\s*([^\s~^$*|=]+)\s*(?:([~^$*|]?=)\s*(.*?)\s*)?$/.exec(body);
  if (!m) throw new Error(`minidom: bad attribute selector "[${body}]"`);
  const name = m[1].toLowerCase();
  if (!m[2]) return { name, op: 'exists', value: null };
  let value = m[3] || '';
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1);
  }
  return { name, op: m[2], value };
}

function matchCompound(node, compound) {
  if (!node || node.type !== 'element' || node.tag === '#document') return false;
  if (compound.tag && compound.tag !== '*' && node.tag !== compound.tag) return false;
  if (compound.id && attrOf(node, 'id') !== compound.id) return false;
  if (compound.classes.length) {
    const classes = classListOf(node);
    for (const cls of compound.classes) if (!classes.includes(cls)) return false;
  }
  for (const pred of compound.attrs) {
    const actual = attrOf(node, pred.name);
    if (actual === null) return false;
    if (pred.op === 'exists') continue;
    if (pred.op === '=' && actual !== pred.value) return false;
    if (pred.op === '^=' && !actual.startsWith(pred.value)) return false;
    if (pred.op === '$=' && !actual.endsWith(pred.value)) return false;
    if (pred.op === '*=' && !actual.includes(pred.value)) return false;
    if (pred.op === '~=' && !actual.split(/\s+/).includes(pred.value)) return false;
    if (pred.op === '|=' && actual !== pred.value && !actual.startsWith(`${pred.value}-`)) return false;
  }
  return true;
}

function matchSequence(node, seq, index) {
  if (!matchCompound(node, seq[index].compound)) return false;
  if (index === 0) return true;
  const combinator = seq[index].combinator;
  if (combinator === '>') {
    const parent = node.parent;
    return !!parent && parent.type === 'element' && matchSequence(parent, seq, index - 1);
  }
  let parent = node.parent;
  while (parent && parent.type === 'element') {
    if (matchSequence(parent, seq, index - 1)) return true;
    parent = parent.parent;
  }
  return false;
}

/** Does `node` match `selector`? */
export function matches(node, selector) {
  const groups = compileSelector(selector);
  return groups.some((seq) => matchSequence(node, seq, seq.length - 1));
}

/** All descendants of `root` matching `selector`, in document order. */
export function querySelectorAll(root, selector) {
  const groups = compileSelector(selector);
  return elements(root).filter((node) => groups.some((seq) => matchSequence(node, seq, seq.length - 1)));
}

/** First descendant of `root` matching `selector`, or null. */
export function querySelector(root, selector) {
  return querySelectorAll(root, selector)[0] || null;
}

// ---------------------------------------------------------------------------
// Serialization (used by /factory/breakage-gen to emit mutated fixtures)
// ---------------------------------------------------------------------------

export function serialize(node) {
  if (!node) return '';
  switch (node.type) {
    case 'text': return node.value;
    case 'comment': return `<!--${node.value}-->`;
    case 'doctype': return `<!${node.value}>`;
    case 'element': break;
    default: return '';
  }
  if (node.tag === '#document') return node.children.map(serialize).join('');
  const attrs = Object.entries(node.attrs || {})
    .map(([k, v]) => (v === '' ? ` ${k}` : ` ${k}="${escapeAttr(v)}"`))
    .join('');
  if (VOID_ELEMENTS.has(node.tag)) return `<${node.tag}${attrs}>`;
  return `<${node.tag}${attrs}>${node.children.map(serialize).join('')}</${node.tag}>`;
}

function escapeAttr(value) {
  return String(value).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
}

export { VOID_ELEMENTS, RAW_TEXT_ELEMENTS };
