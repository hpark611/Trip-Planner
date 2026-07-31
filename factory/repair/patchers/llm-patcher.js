/**
 * llm-patcher — PHASE 0 STUB. Documents the exact invocation contract; makes no call.
 *
 * It is deliberately inert. Phase 0's job is to prove the *loop* — detect, diagnose, patch,
 * verify, report — with a patcher whose behaviour is fully deterministic, so that when the
 * LLM tier is switched on we can attribute any change in fix rate to the model rather than
 * to the harness. Calling a model here would also make the Phase 1 gate measurement
 * (>=70% unattended fix rate) unreproducible.
 *
 * Set FACTORY_LLM_PATCHER=print to have it emit the prompt it *would* send, and exit.
 * There is no setting that makes it call anything: enabling the real tier is a code change
 * (implement `invoke()` below), reviewed on its own, not an env var someone flips at 3am.
 *
 * =====================================================================================
 * THE INVOCATION CONTRACT
 * =====================================================================================
 *
 * COMMAND
 *   claude -p \
 *     --model claude-opus-5 \
 *     --output-format json \
 *     --allowed-tools "" \
 *     --max-turns 1 \
 *     --system-prompt-file repair/prompts/patcher.system.md \
 *     < <the user payload described below, on stdin>
 *
 *   Flags that matter and why:
 *     -p                 non-interactive, one shot. The patcher is a pure function.
 *     --allowed-tools "" NO tools. The model gets everything it needs in the payload and
 *                        must not read files, run commands, or reach the network. This is
 *                        the single most important line: an unattended repair agent with
 *                        filesystem write access is an unattended incident generator.
 *     --max-turns 1      no agentic loop inside the patcher; the LOOP is our loop.
 *     --output-format json  parseable result envelope.
 *
 * STDIN PAYLOAD (JSON, assembled by buildPrompt() below)
 *   {
 *     "task": "repair-extractor-config",
 *     "actor_slug": "...",
 *     "failure_signature": "SELECTOR_MISS",
 *     "diagnosis": { ...output of repair/diagnose.js... },
 *     "current_config": { ...the extractor's CONFIG object... },
 *     "extractor_source": "...full current source of the extractor module...",
 *     "known_good_records": [ ...ground-truth items from the last-known-good fixture... ],
 *     "broken_page_excerpt": "...bounded slice of the failing HTML (see excerptHtml)...",
 *     "good_page_excerpt":   "...matching slice of the last-known-good HTML...",
 *     "constraints": [ ... see CONSTRAINTS below ... ]
 *   }
 *
 * REQUIRED OUTPUT (the model returns ONLY this JSON object)
 *   {
 *     "patched": true|false,
 *     "config": { ...replacement CONFIG object, JSON-serializable... },
 *     "reasoning": "one paragraph, why these selectors",
 *     "confidence": 0.0-1.0,
 *     "escalate_reason": "..."   // required when patched=false
 *   }
 *
 *   NOTE it returns a CONFIG OBJECT, not a file. The loop reconstructs the file with
 *   rewriteConfigBlock(), so the model physically cannot alter code outside the config
 *   block — the guardrail is structural, not a promise in a prompt.
 *
 * CONSTRAINTS SENT TO THE MODEL
 *   1. Output JSON only. No prose outside the object, no code fences.
 *   2. The config must reproduce known_good_records EXACTLY from broken_page_excerpt.
 *   3. Use only these config keys: version, blockSignals, emptyState, item, fields,
 *      embedded. Field specs: at, attr|text, cast, required. `at: ":self"` addresses the
 *      item container.
 *   4. Selectors must use only the supported subset: type, .class, #id, [attr], [attr=v],
 *      [attr^=v], [attr$=v], [attr*=v], descendant, child (>). No pseudo-classes — the
 *      offline harness cannot evaluate them and the patch will be rejected as PARSE_ERROR.
 *   5. Prefer class-only selectors over tag-qualified ones (tag swaps are common); prefer
 *      the shallowest node that carries the value.
 *   6. Do not invent fields, do not drop fields, do not reorder them.
 *   7. If the known values are not present on the broken page at all, set patched=false
 *      and explain. A wrong patch that passes schema validation but returns wrong data is
 *      the worst possible outcome — worse than no patch.
 *
 * COST / ESCALATION POLICY
 *   The loop calls this tier ONLY after the heuristic patcher fails, and only for
 *   repairable signatures (SELECTOR_MISS, SCHEMA_DRIFT). Budget one call per attempt, max
 *   3 attempts per actor per day, and log every call to the provenance record with the
 *   model id and iteration so token spend is attributable per actor. The kill criterion in
 *   PLAN.md §5 ("token+compute spend > revenue") is evaluated from those records.
 *
 * VERIFICATION IS UNCHANGED
 *   Whatever this tier returns goes through the same validatePatch() gate and the same
 *   out-of-process harness verification as a heuristic patch. The model's confidence
 *   score is logged, never trusted.
 */

export const name = 'llm';
export const MODEL = 'claude-opus-5';

/** Bounded HTML excerpt: keeps the payload cheap and the model focused on the record region. */
export function excerptHtml(html, { maxChars = 24000 } = {}) {
  const source = String(html || '');
  if (source.length <= maxChars) return source;
  const bodyStart = Math.max(0, source.toLowerCase().indexOf('<body'));
  return `${source.slice(bodyStart, bodyStart + maxChars)}\n<!-- truncated: ${source.length - maxChars} chars -->`;
}

/** Assemble the exact stdin payload documented above. Pure — safe to call and inspect. */
export function buildPrompt(request) {
  return {
    task: 'repair-extractor-config',
    actor_slug: request.slug,
    failure_signature: request.signature,
    diagnosis: request.diagnosis,
    current_config: request.config,
    extractor_source: request.extractorSource,
    known_good_records: request.knownGoodItems,
    broken_page_excerpt: excerptHtml(request.brokenHtml),
    good_page_excerpt: excerptHtml(request.goodHtml),
    constraints: [
      'Return ONLY a JSON object: {patched, config, reasoning, confidence, escalate_reason}.',
      'The config must reproduce known_good_records exactly from broken_page_excerpt.',
      'Allowed config keys: version, blockSignals, emptyState, item, fields, embedded.',
      'Field spec keys: at, attr, text, cast, required. Use "at": ":self" for the item container itself.',
      'Selector subset only: type, .class, #id, [attr], [attr=v], [attr^=v], [attr$=v], [attr*=v], descendant, ">". No pseudo-classes.',
      'Prefer class-only selectors and the shallowest node carrying the value.',
      'Never invent, drop or reorder fields.',
      'If the known values are absent from the page, set patched=false and explain — a confidently wrong patch is worse than no patch.',
    ],
  };
}

/** The command the production tier will execute. Returned as an array, never shell-joined. */
export function buildCommand({ systemPromptPath = 'repair/prompts/patcher.system.md' } = {}) {
  return [
    'claude', '-p',
    '--model', MODEL,
    '--output-format', 'json',
    '--allowed-tools', '',
    '--max-turns', '1',
    '--system-prompt-file', systemPromptPath,
  ];
}

/**
 * PHASE 0: no call is made. Returns a PatchResult with patched=false and the prompt that
 * would have been sent, so the loop's escalation path is exercised end to end.
 */
export async function patch(request) {
  const prompt = buildPrompt(request);
  const command = buildCommand();
  const notes = [
    'llm-patcher is a Phase 0 stub — no model was invoked.',
    `would run: ${command.join(' ')} (payload on stdin, ${JSON.stringify(prompt).length} bytes)`,
    'enable by implementing invoke() in this file; that is a reviewed code change, not a flag.',
  ];

  if (process.env.FACTORY_LLM_PATCHER === 'print') {
    process.stdout.write(`${JSON.stringify(prompt, null, 2)}\n`);
  }

  return {
    patched: false,
    config: null,
    source: null,
    model: `${MODEL}:stub`,
    confidence: 0,
    notes,
    escalate: true,
    stub: true,
    would_send: { command, payload_bytes: JSON.stringify(prompt).length },
  };
}

/**
 * Production implementation goes here. Sketch, deliberately not wired:
 *
 *   import { spawn } from 'node:child_process';
 *   async function invoke(prompt) {
 *     const child = spawn(buildCommand()[0], buildCommand().slice(1), { stdio: ['pipe','pipe','pipe'] });
 *     child.stdin.end(JSON.stringify(prompt));
 *     const raw = await collect(child.stdout);          // enforce a hard timeout
 *     const envelope = JSON.parse(raw);                 // claude -p --output-format json
 *     const result = JSON.parse(envelope.result);       // the model's JSON object
 *     return result;                                    // -> {patched, config, ...}
 *   }
 *
 * Then: validatePatch() -> rewriteConfigBlock() -> harness verify. Same gates as heuristic.
 */
export default { name, patch, buildPrompt, buildCommand, excerptHtml };
