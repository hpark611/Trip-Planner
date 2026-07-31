/**
 * Schema validation and ground-truth comparison for extracted records.
 * Zero dependencies (see /factory/NETWORK-PROBE.md for why nothing here may need npm).
 */

/**
 * Validate records against an extractor's exported SCHEMA.
 * @param {object[]} items
 * @param {object} schema field -> { type, required, description }
 * @returns {{valid: boolean, errors: string[], fieldMisses: object, checked: number}}
 */
export function validateItems(items, schema) {
  const errors = [];
  const fieldMisses = {};
  for (const field of Object.keys(schema || {})) fieldMisses[field] = 0;

  for (const [index, item] of (items || []).entries()) {
    for (const [field, spec] of Object.entries(schema || {})) {
      const value = item[field];
      const absent = value === null || value === undefined || value === '';
      if (absent) {
        fieldMisses[field] += 1;
        if (spec.required) errors.push(`item[${index}]: missing required field "${field}"`);
        continue;
      }
      if (spec.type === 'number' && typeof value !== 'number') {
        errors.push(`item[${index}]: "${field}" expected number, got ${typeof value}`);
      } else if (spec.type === 'string' && typeof value !== 'string') {
        errors.push(`item[${index}]: "${field}" expected string, got ${typeof value}`);
      } else if (spec.type === 'boolean' && typeof value !== 'boolean') {
        errors.push(`item[${index}]: "${field}" expected boolean, got ${typeof value}`);
      }
    }
    for (const key of Object.keys(item)) {
      if (schema && !(key in schema)) errors.push(`item[${index}]: unexpected field "${key}"`);
    }
  }

  return { valid: errors.length === 0, errors, fieldMisses, checked: (items || []).length };
}

/**
 * Compare extracted records against a fixture's ground truth.
 * Only fields present in the expected record are compared, so an actor may add metadata
 * (e.g. scrapedAt) without invalidating fixtures. Order is significant: the DOM order of
 * records is part of the contract for paginated sources.
 *
 * @param {object[]} actual
 * @param {object[]} expected
 * @returns {{match: boolean, summary: string, mismatches: object[], countDelta: number}}
 */
export function compareItems(actual, expected) {
  const mismatches = [];
  const a = actual || [];
  const e = expected || [];
  const countDelta = a.length - e.length;

  const limit = Math.min(a.length, e.length);
  for (let i = 0; i < limit; i += 1) {
    for (const [field, want] of Object.entries(e[i])) {
      const got = a[i][field];
      if (!deepEqual(got, want)) {
        mismatches.push({ index: i, field, expected: want, actual: got === undefined ? null : got });
      }
    }
  }
  for (let i = limit; i < e.length; i += 1) mismatches.push({ index: i, field: '*', expected: e[i], actual: null });
  for (let i = limit; i < a.length; i += 1) mismatches.push({ index: i, field: '*', expected: null, actual: a[i] });

  const match = mismatches.length === 0 && countDelta === 0;
  const fields = [...new Set(mismatches.map((m) => m.field))];
  const summary = match
    ? `${a.length}/${e.length} records match ground truth`
    : `${mismatches.length} mismatches across ${fields.length} field(s) [${fields.slice(0, 6).join(', ')}]`
      + (countDelta === 0 ? '' : `; record count off by ${countDelta}`);

  return { match, summary, mismatches, countDelta };
}

export function deepEqual(a, b) {
  if (a === b) return true;
  if (typeof a !== typeof b) return false;
  if (a === null || b === null) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((value, i) => deepEqual(value, b[i]));
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a);
    const kb = Object.keys(b);
    return ka.length === kb.length && ka.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}
