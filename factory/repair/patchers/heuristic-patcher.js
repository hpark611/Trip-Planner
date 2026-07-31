/**
 * heuristic-patcher — the deterministic, zero-token, zero-network patcher.
 *
 * It rebuilds the extractor's CONFIG from the candidates in the diagnosis, then does a
 * bounded greedy search over candidate combinations, trial-running each one in-process
 * against the broken page and comparing the output to the last-known-good records. It
 * only reports success on an EXACT match to ground truth.
 *
 * WHY THIS EXISTS AT ALL, GIVEN THAT PRODUCTION WILL USE AN LLM
 *   1. It is free and instant. Every breakage it fixes is a breakage we never pay tokens
 *      for. At the portfolio scale the plan targets, the cheap tier has to carry the
 *      routine cases or the repair loop's unit economics invert.
 *   2. It is the LLM patcher's control group. The Phase 1 gate is ">=70% unattended fix
 *      rate"; without a deterministic baseline we cannot tell whether the LLM is adding
 *      value or just adding cost.
 *   3. It is deterministic, so a repair is reproducible from the provenance log.
 *
 * WHAT IT CAN FIX (verified against /factory/harness/fixtures/job-board-scraper/mutated-v1)
 *   CLASS_RENAME, TAG_SWAP, WRAPPER_INSERT, CONTAINER_FLATTEN, ATTR_RENAME, ID_RENAME,
 *   TEXT_CHROME (values re-wrapped in extra elements), JSON_KEY_RENAME, JSON_PATH_MOVE.
 *
 * WHAT IT CANNOT FIX (escalate to the LLM patcher)
 *   The values themselves changed; a field split or merged; records moved behind an XHR
 *   endpoint or pagination; the page now requires interaction. All of these show up as
 *   "could not locate known value", which is a clean escalation signal rather than a
 *   silently wrong patch.
 */

import { createDoc } from '../../lib/dom-adapter.js';
import { compareItems } from '../../harness/lib/schema.js';
import { rewriteConfigBlock, trialRun } from '../patcher.js';

const MAX_ITEM_CANDIDATES = 3;
const MAX_FIELD_CANDIDATES = 3;
const MAX_TRIALS = 60;

export const name = 'heuristic';

/**
 * @param {object} request see the PatchRequest typedef in ../patcher.js
 * @returns {Promise<object>} PatchResult
 */
export async function patch(request) {
  const notes = [];
  const { diagnosis, config, extractorModule, extractorSource, brokenHtml, knownGoodItems, ctx } = request;

  if (!diagnosis.item_candidates.length) {
    return fail('diagnosis produced no item-container candidates', notes);
  }

  const doc = createDoc(brokenHtml);
  let trials = 0;
  let best = null;

  const itemOptions = diagnosis.item_candidates.slice(0, MAX_ITEM_CANDIDATES);
  for (const itemCandidate of itemOptions) {
    // Start from the current config so non-selector settings (block signals, empty-state
    // signals, version) survive a repair untouched.
    const candidateConfig = {
      ...structuredClone(config),
      item: itemCandidate.selector,
      fields: {},
    };
    notes.push(`item container -> "${itemCandidate.selector}" (${itemCandidate.method}, conf ${itemCandidate.confidence})`);

    // Field choice indices, advanced only for fields that are actually still wrong.
    const choice = {};
    for (const field of Object.keys(config.fields || {})) choice[field] = 0;

    if (diagnosis.embedded_candidates) {
      const e = diagnosis.embedded_candidates;
      candidateConfig.embedded = {
        at: e.at,
        arrayPath: e.arrayPath,
        joinOn: e.joinOn,
        fields: { ...(config.embedded && config.embedded.fields ? {} : {}), ...e.fields },
      };
      notes.push(`embedded JSON -> ${e.at} @ "${e.arrayPath}" join ${e.joinOn.jsonKey} (${e.evidence})`);
      if (e.unmapped_fields && e.unmapped_fields.length) {
        notes.push(`embedded fields still unmapped: ${e.unmapped_fields.join(', ')}`);
      }
    }

    for (let round = 0; round < MAX_FIELD_CANDIDATES && trials < MAX_TRIALS; round += 1) {
      applyFieldChoices(candidateConfig, config, diagnosis, choice);
      const trial = trialRun(extractorModule, doc, ctx, candidateConfig);
      trials += 1;

      if (trial.error) {
        notes.push(`trial ${trials}: extractor threw (${trial.error.message}) — rejecting candidate`);
        break;
      }

      const comparison = compareItems(trial.items, knownGoodItems);
      const score = scoreOf(comparison, trial.items.length, knownGoodItems.length);
      if (!best || score > best.score) {
        best = { score, comparison, config: structuredClone(candidateConfig), trial: trials };
      }

      if (comparison.match) {
        notes.push(`trial ${trials}: EXACT match on all ${trial.items.length} records`);
        return succeed(candidateConfig, extractorSource, notes, comparison, trials);
      }

      notes.push(`trial ${trials}: ${comparison.summary}`);
      const advanced = advanceFailingFields(comparison, diagnosis, choice);
      if (!advanced.length) break;
      notes.push(`retrying with next candidate for: ${advanced.join(', ')}`);
    }
  }

  notes.push(`no exact match after ${trials} trial(s); best was "${best ? best.comparison.summary : 'nothing'}"`);
  if (diagnosis.unresolved.length) notes.push(`unresolved from diagnosis: ${diagnosis.unresolved.join(' | ')}`);
  return {
    patched: false,
    config: best ? best.config : null,
    source: null,
    model: name,
    confidence: best ? Number(Math.min(0.6, best.score).toFixed(2)) : 0,
    notes,
    escalate: true,
  };
}

function applyFieldChoices(candidateConfig, config, diagnosis, choice) {
  candidateConfig.fields = {};
  for (const [field, spec] of Object.entries(config.fields || {})) {
    const candidates = diagnosis.field_candidates[field] || [];
    const picked = candidates[choice[field]];
    if (!picked) {
      // Keep the old spec rather than dropping the field: dropping it would silently change
      // the output contract, which is worse than a field that stays null and fails schema.
      candidateConfig.fields[field] = { ...spec };
      continue;
    }
    const next = { at: picked.at };
    if (picked.attr) next.attr = picked.attr;
    else next.text = true;
    if (spec.cast) next.cast = spec.cast;
    if (spec.required) next.required = true;
    candidateConfig.fields[field] = next;
  }
}

function advanceFailingFields(comparison, diagnosis, choice) {
  const failing = new Set(comparison.mismatches.map((m) => m.field).filter((f) => f !== '*'));
  const advanced = [];
  for (const field of failing) {
    const candidates = diagnosis.field_candidates[field] || [];
    if (choice[field] + 1 < Math.min(candidates.length, MAX_FIELD_CANDIDATES)) {
      choice[field] += 1;
      advanced.push(`${field}#${choice[field]}`);
    }
  }
  return advanced;
}

function scoreOf(comparison, actualCount, expectedCount) {
  if (!expectedCount) return 0;
  const countScore = 1 - Math.min(1, Math.abs(actualCount - expectedCount) / expectedCount);
  const fieldScore = 1 - Math.min(1, comparison.mismatches.length / Math.max(1, expectedCount * 4));
  return Number(((countScore * 0.4) + (fieldScore * 0.6)).toFixed(4));
}

function succeed(candidateConfig, extractorSource, notes, comparison, trials) {
  return {
    patched: true,
    config: candidateConfig,
    source: rewriteConfigBlock(extractorSource, candidateConfig),
    model: name,
    confidence: 0.95,
    notes,
    trials,
    comparison_summary: comparison.summary,
  };
}

function fail(reason, notes) {
  notes.push(reason);
  return { patched: false, config: null, source: null, model: name, confidence: 0, notes, escalate: true };
}

export default { name, patch };
