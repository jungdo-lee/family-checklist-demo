import { fmtMan } from '../state';
import Anthropic from '@anthropic-ai/sdk';
import type { AgentEvent, AgentRequest, Ask, Outcome, Pending, PendingEdit, SuggestedAction, TraceStep } from './events';
import { buildSystem, SYSTEM_STATIC } from './prompt';
import { toolByName, toolParams, type ToolDef } from '../tools';
import { detectTarget, MEMBER_LABEL, REQUESTER } from '../gateway/identity';
import { classifyIntent } from '../gateway/intent';
import { POL04_FALLBACK, firstRecommendation, prePolicy } from '../gateway/policy';
import { CHECKLIST_URL } from '../config';
import type { FamilyState } from '../state';
import { itemById } from '../data/checklist';
import { memberById } from '../data/members';
import { claimExecution, loadExecution, saveExecution } from '../mcp/store';

type Msg = Anthropic.Beta.BetaMessageParam;
type Emit = (e: AgentEvent) => void;

// Defaults to the cheapest model, Claude Haiku 5.5 ($0.10 / $0.50 per MTok). Override with AGENT_MODEL (e.g. claude-sonnet-5-5, claude-opus-5-5)
const MODEL = process.env.AGENT_MODEL ?? 'claude-haiku-5-5';
// Server-side refusal fallback is not supported on Haiku
const FALLBACK = MODEL.startsWith('claude-haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
const MAX_ITER = 8;
const MEMBER_IDS = ['me', 'spouse', 'parents', 'first'];

// Tool only for asking back. It just shows choices on the screen, so it is not exposed over MCP (external assistants)
const ASK_TOOL = {
  name: 'ask_user',
  description: 'Shows fitting choices on the screen when asking the user back or suggesting a next step. Write the whole answer and the question first, call this once at the very end, and write nothing after it. kind: confirm = go ahead or not (yes/no), choice = pick from set options (options required), member = pick a family member, account = pick an account, amount = enter an amount (in units of 10,000 KRW).',
  input_schema: {
    type: 'object' as const,
    properties: {
      kind: { type: 'string', enum: ['confirm', 'choice', 'member', 'account', 'amount'] },
      question: { type: 'string', description: 'One short question to show on the screen' },
      options: { type: ['array', 'null'], items: { type: 'string' }, description: '2 to 5 options for choice, otherwise null' },
      memberIds: { type: ['array', 'null'], items: { type: 'string', enum: MEMBER_IDS }, description: 'Family members to choose from for member or account. null means all' },
      amountPresets: { type: ['array', 'null'], items: { type: 'integer' }, description: 'Up to 4 suggested amounts (units of 10,000 KRW) for amount, otherwise null' },
    },
    required: ['kind', 'question', 'options', 'memberIds', 'amountPresets'],
    additionalProperties: false,
  },
};

function normalizeAsk(i: Record<string, unknown>): Ask {
  const kinds: Ask['kind'][] = ['confirm', 'choice', 'member', 'account', 'amount'];
  const arr = (v: unknown) => (Array.isArray(v) ? v : undefined);
  const options = arr(i.options)?.map(String).filter(Boolean).slice(0, 6);
  let kind = kinds.includes(i.kind as Ask['kind']) ? (i.kind as Ask['kind']) : 'confirm';
  if (kind === 'choice' && !options?.length) kind = 'confirm';
  return {
    kind,
    question: typeof i.question === 'string' ? i.question : undefined,
    options,
    memberIds: arr(i.memberIds)?.map(String).filter((id) => MEMBER_IDS.includes(id)),
    amountPresets: arr(i.amountPresets)?.filter((n): n is number => typeof n === 'number' && n > 0).slice(0, 4),
  };
}

// Record of approved actions. Used by 'Check result'after a dropped connection and to prevent running twice. Kept in shared storage (Vercel Blob, or process memory without it)
// declined: the user declined the card. Kept so that the same card cannot be approved later
// pending: an approval claimed this record and has not saved a result yet. It is running, or the server stopped before the result was saved
export interface Execution { result: string; outcome: Outcome; state: FamilyState; at: string; declined?: boolean; pending?: boolean }
export const getExecution = (toolUseId: string) => loadExecution<Execution>(toolUseId);
let seq = 0;
const sid = () => `s${Date.now()}${seq++}`;

function consentLabel(state: FamilyState, memberId: string) {
  const c = state.consents[memberId];
  if (!c) return 'Not applicable';
  return `Read ${c.read ? 'granted' : 'none'} - act ${c.execute ? 'granted' : 'none'}`;
}

function needsConsent(tool: ToolDef, input: Record<string, unknown>, state: FamilyState) {
  // POL-02: consent to act for a family member applies only to approval tools. Status changes and added events (write) can be undone, so they run at once
  if (tool.kind !== 'approve') return false;
  if (tool.name === 'request_consent') return false;
  const target = tool.target?.(input);
  return !!target && target !== 'me' && !state.consents[target]?.execute;
}

function editFor(tool: ToolDef, input: Record<string, unknown>): PendingEdit | undefined {
  const e = tool.edit;
  if (!e) return undefined;
  const out: PendingEdit = {};
  if (e.amountKey) out.amount = { value: typeof input[e.amountKey] === 'number' ? (input[e.amountKey] as number) : null, max: e.amountMax };
  if (e.memberKey && e.members) out.member = { value: (input[e.memberKey] as string | null) ?? null, options: e.members, label: e.memberLabel ?? 'Target' };
  return out;
}

type Edits = { amount?: number; member?: string };
// Validates values edited on the card and applies them to a copy of the input. Returns what was applied and why the rest was not
function applyEdits(tool: ToolDef, input: Record<string, unknown>, edits: Edits): { errs: string[]; applied: Edits } {
  const e = tool.edit;
  const errs: string[] = [];
  const applied: Edits = {};
  if (!e) return { errs: ['This request cannot be edited'], applied };
  if (edits.amount !== undefined) {
    if (!e.amountKey) errs.push('The amount of this request cannot be changed');
    else if (!Number.isInteger(edits.amount) || edits.amount <= 0) errs.push('Enter the amount as a whole number of 1 or more (x 10,000 KRW)');
    else if (e.amountMax && edits.amount > e.amountMax) errs.push(`The maximum is ${fmtMan(e.amountMax)}`);
    else { input[e.amountKey] = edits.amount; applied.amount = edits.amount; }
  }
  if (edits.member !== undefined) {
    if (!e.memberKey || !e.members?.includes(edits.member)) errs.push('This person cannot be selected');
    else if (tool.name === 'transfer_funds' && edits.member === input.fromMemberId) errs.push('You cannot send to the owner of the withdrawal account');
    else { input[e.memberKey] = edits.member; if (tool.name === 'transfer_funds') input.toAccount = null; applied.member = edits.member; }
  }
  return { errs, applied };
}

function pendingFor(tool: ToolDef, input: Record<string, unknown>, state: FamilyState, toolUseId: string, kind: 'consent' | 'approval'): Pending {
  const target = tool.target?.(input);
  if (kind === 'consent') {
    const m = memberById(target ?? '');
    return { toolUseId, kind, tool: tool.name, input, memberId: target, summary: { title: `${m?.chip ?? ''} - consent needed to act for them`, lines: [{ label: 'Requested action', after: tool.approval?.(input, state).title ?? tool.name }, { label: 'Target', after: m?.name ?? '' }, { label: 'Consent method', after: 'Consent request by message (in the demo it can be approved at once)' }], reversible: true, undo: 'Consent can be withdrawn at any time', onBehalfOf: target ?? '', source: 'Consent' } };
  }
  return { toolUseId, kind, tool: tool.name, input, memberId: target, summary: tool.approval?.(input, state) ?? { title: tool.name, lines: [], reversible: true, onBehalfOf: target ?? 'me', source: tool.source }, edit: editFor(tool, input) };
}

const HELD_RESULT = 'The user asked something else before approving. This action is still waiting for approval. Do not call the same tool again; wait until the user decides on the card.';

// If the user sends a new question without answering an approval card, fill the tool_use that lacks a tool_result with a 'kept waiting' result to keep the history valid.
// The card stays on the screen; if the user approves later, resume finds the tool_use in the history and runs it.
// skipId: the target of an approval response (resume). If it is the tool_use of the last message, leave it so the real result is attached as its tool_result
function sanitizeHistory(messages: Msg[], trace?: (s: Omit<TraceStep, 'id'>) => void, skipId?: string): { messages: Msg[]; held: string[] } {
  const out: Msg[] = [];
  const held: string[] = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    out.push(m);
    if (m.role !== 'assistant' || !Array.isArray(m.content)) continue;
    const uses = (m.content as Anthropic.Beta.BetaContentBlockParam[]).filter((b): b is Anthropic.Beta.BetaToolUseBlockParam => b.type === 'tool_use');
    if (uses.length === 0) continue;
    const next = messages[i + 1];
    const answered = new Set<string>();
    if (next && next.role === 'user' && Array.isArray(next.content)) {
      for (const b of next.content as Anthropic.Beta.BetaContentBlockParam[]) if (b.type === 'tool_result') answered.add(b.tool_use_id);
    }
    const missing = uses.filter((u) => !answered.has(u.id) && !(u.id === skipId && i === messages.length - 1));
    if (missing.length === 0) continue;
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = missing.map((u) => ({ type: 'tool_result', tool_use_id: u.id, content: HELD_RESULT }));
    for (const u of missing) held.push(u.name);
    if (next && next.role === 'user' && Array.isArray(next.content)) {
      // Merge into the same user message
      messages[i + 1] = { ...next, content: [...results, ...(next.content as Anthropic.Beta.BetaContentBlockParam[])] };
    } else {
      out.push({ role: 'user', content: results });
    }
    trace?.({ phase: 'approval', title: `${missing.length} pending approval(s) kept`, detail: 'A new request came in without an answer, so nothing ran and the card is kept', status: 'warn' });
  }
  return { messages: out, held };
}

// Finds the tool_use to approve in the whole history. answered means it was already filled with a 'kept waiting' result, so the outcome is sent as text instead of a tool_result
function findToolUse(messages: Msg[], toolUseId: string): { block: Anthropic.Beta.BetaToolUseBlockParam; answered: boolean } | undefined {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i];
    if (m.role !== 'assistant' || !Array.isArray(m.content)) continue;
    const block = (m.content as Anthropic.Beta.BetaContentBlockParam[]).find((b): b is Anthropic.Beta.BetaToolUseBlockParam => b.type === 'tool_use' && b.id === toolUseId);
    if (!block) continue;
    const next = messages[i + 1];
    const answered = !!next && next.role === 'user' && Array.isArray(next.content) && (next.content as Anthropic.Beta.BetaContentBlockParam[]).some((b) => b.type === 'tool_result' && b.tool_use_id === toolUseId);
    return { block, answered };
  }
  return undefined;
}

// Sums up the result after approval in the form shown on the card
function outcomeOf(result: unknown): Outcome {
  const r = (result && typeof result === 'object' ? result : {}) as Record<string, unknown>;
  if (typeof r.error === 'string') return { status: 'failed', label: 'Not executed', detail: r.error };
  const label = typeof r.status === 'string' ? r.status : 'Done';
  const receipt = [r.txId, r.policyNo, r.requestNo, r.claimNo].find((v): v is string => typeof v === 'string');
  const next = typeof r.scheduledFor === 'string' ? `Maturity date ${r.scheduledFor} (runs automatically)`
    : typeof r.eta === 'string' ? r.eta
    : typeof r.paymentEta === 'string' ? `Paid within ${r.paymentEta}`
    : typeof r.effective === 'string' ? `${r.effective} onward`
    : undefined;
  const ck = r.checklist as { itemId?: unknown } | undefined;
  const itemId = typeof ck?.itemId === 'string' ? ck.itemId : undefined;
  return { status: /received|scheduled|under review/i.test(label) ? 'accepted' : 'done', label, receipt, next, itemId };
}

// sink: lets the route return a history with results applied even if an error stops the run. dirty means something was executed
// client: evals pass a scripted client here so the loop runs without the API
export async function runAgent(req: AgentRequest, emit: Emit, sink: { messages?: unknown[]; dirty?: boolean } = {}, client: Anthropic = new Anthropic()): Promise<void> {
  let state: FamilyState = req.state;
  const sanitized = sanitizeHistory((req.messages ?? []) as Msg[], (s) => emit({ type: 'trace', step: { id: sid(), ...s } }), req.resume?.toolUseId);
  const messages = sanitized.messages;
  sink.messages = messages;
  const touched: string[] = [];
  let sensitive = false;
  // POL-04: true when the request itself was flagged, so the answer is checked more strictly
  let strict = false;
  let sensitiveTarget: string | undefined;
  const executed = new Set<string>();
  const usage = { calls: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0 };
  const trace = (step: Omit<TraceStep, 'id'>) => emit({ type: 'trace', step: { id: sid(), ...step } });

  // ---- Gateway (for a new message) ----
  if (req.text) {
    const ruleTarget = detectTarget(req.text, '');
    const target = ruleTarget || req.chip || 'family';
    trace({ phase: 'identity', title: `Requester ${MEMBER_LABEL[REQUESTER]} -> Target ${MEMBER_LABEL[target] ?? target}`, status: 'ok', detail: `Based on: ${ruleTarget ? 'keyword in the message' : 'selected chip'} - chip: ${MEMBER_LABEL[req.chip] ?? req.chip}`, source: ruleTarget ? 'Rules' : 'Chip' });
    const intent = classifyIntent(req.text);
    trace({ phase: 'intent', title: intent.guideId ? `${intent.guideId} - ${intent.id}` : intent.id, detail: `${intent.label} (rule confidence ${Math.round(intent.confidence * 100)}%)`, status: intent.confidence >= 0.6 ? 'ok' : 'warn', source: 'Rule match' });
    const consentTarget = target === 'family' ? 'me' : target;
    trace({ phase: 'consent', title: `${MEMBER_LABEL[consentTarget] ?? consentTarget}: ${consentLabel(state, consentTarget)}`, status: state.consents[consentTarget]?.execute ? 'ok' : 'warn' });
    const decisions = prePolicy(req.text, intent, target, state);
    strict = decisions.some((d) => d.rule === 'POL-04');
    if (decisions.some((d) => d.rule === 'POL-05')) { sensitive = true; sensitiveTarget = target === 'family' ? 'parents' : target; }
    for (const d of decisions) trace({ phase: 'policy', title: `${d.rule} - ${d.result === 'allow' ? 'passed' : d.result === 'warn' ? 'caution' : 'Blocked'}`, detail: d.detail, status: d.result === 'allow' ? 'ok' : d.result });
    const notes = decisions.filter((d) => d.note).map((d) => `[${d.rule}] ${d.note}`);
    // The model sometimes skips the comforting phrase in chats about illness, hospital stays or death, so remind it for this message
    if (/hospital|surgery|\bsick\b|\bill\b|illness|diagnos|\bdeath\b|\bdied\b|passed away|funeral/i.test(req.text)) notes.push('[Empathy] Start the answer with one short comforting sentence that fits the situation (for example: "I am sorry to hear your father is in the hospital."). Then go straight to the guidance.');
    if (sanitized.held.length) notes.push(`[Waiting for approval] ${sanitized.held.join(', ')}: waiting for the user to approve. Answer the question, but do not call the same tool again; the user decides on the card whether it runs.`);
    const content: Anthropic.Beta.BetaContentBlockParam[] = [{ type: 'text', text: req.text }];
    if (notes.length) content.push({ type: 'text', text: `[Operating policy note - not visible to the user]\nLikely target member: ${target}\n${notes.join('\n')}` });
    else content.push({ type: 'text', text: `[Operating policy note - not visible to the user]\nLikely target member: ${target}` });
    messages.push({ role: 'user', content });
  }

  // ---- Resume (approval or consent response) ----
  if (req.resume) {
    const found = findToolUse(messages, req.resume.toolUseId);
    if (!found) { emit({ type: 'error', message: 'Could not find the request to approve. Please ask again.' }); emit({ type: 'done', messages }); return; }
    const { block, answered } = found;
    const tool = toolByName(block.name)!;
    // Leave the tool_use in the history (the original request from the model) as is; apply values changed on the card only to a copy
    const input = { ...(block.input as Record<string, unknown>) };
    if (req.resume.decision !== 'reject' && (await getExecution(block.id))?.declined) {
      trace({ phase: 'approval', title: `${tool.approval?.(input, state).title ?? tool.name} - already declined`, detail: 'A declined request cannot be approved later. Nothing ran', status: 'block', source: tool.source });
      emit({ type: 'outcome', outcome: { status: 'failed', label: 'Not executed', detail: 'This request was declined earlier. Please ask again.' } });
      emit({ type: 'done', messages });
      return;
    }
    const { errs, applied } = req.resume.edits ? applyEdits(tool, input, req.resume.edits) : { errs: [] as string[], applied: {} as Edits };
    const editsOut = Object.keys(applied).length ? applied : undefined;
    // When the amount or target is edited on the card: show the same card again with the new content. Nothing runs
    if (req.resume.decision === 'edit') {
      const ed = req.resume.edits ?? {};
      // Leave a note in the history so the model knows about the edit. If the tool_use is still unanswered, fill it with an 'edited, still waiting' result; if it was already answered, add a hidden note
      if (!errs.length) {
        const desc = [ed.amount !== undefined ? `Amount ${fmtMan(ed.amount)}` : '', ed.member !== undefined ? `${tool.edit?.memberLabel ?? 'Target'} ${MEMBER_LABEL[ed.member] ?? ed.member}` : ''].filter(Boolean).join(', ');
        const note = `The user changed values directly on the approval card (${desc}). The original request stays as is, and the new values are used when it is approved. It is still waiting for approval. Do not call the same tool again; wait until the user decides on the card.`;
        messages.push(answered
          ? { role: 'user', content: [{ type: 'text', text: `[Approval card edit - not visible to the user] ${note}` }] }
          : { role: 'user', content: [{ type: 'tool_result', tool_use_id: block.id, content: note }] });
      }
      const kind = needsConsent(tool, input, state) ? 'consent' : 'approval';
      const p: Pending = { ...pendingFor(tool, input, state, block.id, kind), edited: !!editsOut, edits: editsOut };
      trace({ phase: 'approval', title: `${p.summary.title} - edited`, detail: errs.length ? `Not applied: ${errs.join(' / ')}` : JSON.stringify(req.resume.edits), status: errs.length ? 'warn' : 'ok', source: tool.source });
      emit({ type: 'pending', pending: p });
      emit({ type: 'done', messages });
      return;
    }
    const title = tool.approval?.(input, state).title ?? tool.name;
    // Never run the same approval twice. If there is a finished record, reuse its result.
    // Otherwise only the request that claims the record runs the tool. A request that finds it claimed runs nothing and returns null: the action is running elsewhere, or ran and its result was lost
    const runOnce = async (): Promise<string | null> => {
      const prev = await getExecution(block.id);
      if (prev && !prev.pending) {
        trace({ phase: 'approval', title: `${title} - already executed`, detail: `reusing the result from ${prev.at}`, status: 'ok', source: tool.source });
        return prev.result;
      }
      if (prev || !(await claimExecution(block.id, { result: '', outcome: { status: 'processing', label: 'Running' }, state, at: new Date().toISOString(), pending: true } satisfies Execution))) {
        trace({ phase: 'approval', title: `${title} - not run again`, detail: 'Another request already started this approval and no result is saved yet', status: 'warn', source: tool.source });
        return null;
      }
      const r = execTool(tool, input);
      try { await saveExecution(block.id, { result: r, outcome: outcomeOf(JSON.parse(r)), state, at: new Date().toISOString() } satisfies Execution); }
      catch (e) { trace({ phase: 'approval', title: 'Could not save the execution record', detail: e instanceof Error ? e.message : String(e), status: 'warn' }); }
      return r;
    };
    const finish = (r: string | null) => {
      if (r === null) {
        emit({ type: 'outcome', outcome: { status: 'unknown', label: 'Could not confirm the result', detail: 'This approval was already started and has no saved result. It was not run again.' } });
        pushResult('Not run again: this approval was already started by another request and its result is not known. Tell the user to check the account before asking again.');
        return;
      }
      emit({ type: 'outcome', outcome: outcomeOf(JSON.parse(r)) });
      pushResult(r);
    };
    // When answering the last tool_use directly, send a tool_result; when it was already answered as 'kept waiting'and decided later, send it as user text
    const pushResult = (content: string) => messages.push(answered
      ? { role: 'user', content: [{ type: 'text', text: `[Approval card response - not visible to the user] ${title}: ${content}` }] }
      : { role: 'user', content: [{ type: 'tool_result', tool_use_id: block.id, content }] });
    if (req.resume.decision === 'reject') {
      trace({ phase: 'approval', title: `${title} - declined`, status: 'block' });
      pushResult('The user declined. Nothing was executed.');
      try { await saveExecution(block.id, { result: '', outcome: { status: 'failed', label: 'Declined' }, state, at: new Date().toISOString(), declined: true } satisfies Execution); }
      catch (e) { trace({ phase: 'approval', title: 'Could not save the decline', detail: e instanceof Error ? e.message : String(e), status: 'warn' }); }
    } else if (needsConsent(tool, input, state)) {
      const target = tool.target!(input)!;
      state = { ...state, consents: { ...state.consents, [target]: { read: true, execute: true } } };
      emit({ type: 'state', state });
      trace({ phase: 'consent', title: `${MEMBER_LABEL[target]} - consent to act granted`, status: 'ok', source: 'Consent' });
      if (tool.kind === 'approve') {
        emit({ type: 'outcome', outcome: { status: 'done', label: 'Consent complete - please check before it runs' } });
        const p: Pending = { ...pendingFor(tool, input, state, block.id, 'approval'), edited: !!editsOut, edits: editsOut };
        trace({ phase: 'approval', title: `${p.summary.title} - waiting for approval`, status: 'pending', source: tool.source });
        emit({ type: 'pending', pending: p });
        emit({ type: 'done', messages });
        return;
      }
      finish(await runOnce());
    } else {
      trace({ phase: 'approval', title: `${title} - approved`, status: 'ok', source: tool.source });
      finish(await runOnce());
    }
  }

  function execTool(tool: ToolDef, input: Record<string, unknown>) {
    const t0 = Date.now();
    const out = tool.run(input, state);
    executed.add(tool.name);
    if (tool.kind !== 'read') sink.dirty = true;
    // POL-05: in illness or hospital situations, leave Estate items out of the suggestions
    if (sensitive && (tool.name === 'get_checklist' || tool.name === 'search_checklist')) {
      const r = out.result as { items?: { category: string }[] } | { category: string }[];
      if (Array.isArray(r)) out.result = r.filter((i) => i.category !== 'Estate');
      else if (r && Array.isArray(r.items)) { r.items = r.items.filter((i) => i.category !== 'Estate'); (r as { total?: number }).total = r.items.length; }
      trace({ phase: 'policy', title: 'POL-05 - applied', detail: 'Estate items left out of this answer', status: 'warn' });
    }
    if (out.state) { state = out.state; emit({ type: 'state', state }); }
    if (typeof input.itemId === 'string') touched.push(input.itemId);
    if (out.result && typeof out.result === 'object' && 'checklist' in out.result && (out.result as { checklist?: { itemId?: string } }).checklist?.itemId) touched.push((out.result as { checklist: { itemId: string } }).checklist.itemId);
    trace({ phase: 'tool', title: tool.name, detail: tool.kind === 'read' ? 'Read' : tool.kind === 'write' ? 'Applied immediately' : 'run after approval', status: out.warning ? 'warn' : 'ok', ms: Date.now() - t0, source: tool.source, input, output: out.result });
    if (tool.name === 'set_child_assets' && out.warning) trace({ phase: 'policy', title: 'POL-03 - caution', detail: out.warning, status: 'warn' });
    return JSON.stringify(out.result);
  }

  // ---- Orchestrator loop ----
  const system: Anthropic.Beta.BetaTextBlockParam[] = [
    { type: 'text', text: SYSTEM_STATIC, cache_control: { type: 'ephemeral' } },
    { type: 'text', text: buildSystem(state).slice(SYSTEM_STATIC.length) },
  ];

  for (let iter = 0; iter < MAX_ITER; iter++) {
    const stream = client.beta.messages.stream({
      model: MODEL,
      max_tokens: 4096,
      system,
      tools: [...toolParams, ASK_TOOL],
      tool_choice: { type: 'auto', disable_parallel_tool_use: true },
      output_config: { effort: 'low' },
      ...FALLBACK,
      messages,
    });
    let streamed = 0;
    // POL-04: text reaches the user one finished sentence at a time, after it is checked. From the first recommending sentence on, the fixed answer is sent instead
    let held = '';
    let shown = '';
    let cut = false;
    const show = (text: string) => {
      if (cut || !text) return;
      const at = firstRecommendation(text, strict);
      const out = at < 0 ? text : text.slice(0, at) + POL04_FALLBACK;
      if (at >= 0) {
        cut = true;
        trace({ phase: 'policy', title: 'POL-04 - answer replaced', detail: 'The answer recommended a specific product, so it was cut there and a fixed answer was sent instead', status: 'block' });
      }
      streamed += out.length; shown += out;
      emit({ type: 'text', delta: out });
    };
    stream.on('text', (delta) => {
      held += delta;
      const ready = held.match(/^[\s\S]*(?:[.!?](?=\s)|\n)/)?.[0] ?? '';
      held = held.slice(ready.length);
      show(ready);
    });
    const msg = await stream.finalMessage();
    show(held);
    // Text written before a tool call ("let me look that up first" and so on) overlaps with the final answer, so it is removed. Text before ask_user is the answer itself and is kept
    const asking = msg.content.some((b) => b.type === 'tool_use' && b.name === ASK_TOOL.name);
    if (msg.stop_reason === 'tool_use' && streamed > 0 && !asking) emit({ type: 'text_reset' });
    usage.calls += 1; usage.input += msg.usage.input_tokens; usage.output += msg.usage.output_tokens; usage.cacheWrite += msg.usage.cache_creation_input_tokens ?? 0; usage.cacheRead += msg.usage.cache_read_input_tokens ?? 0;
    let content = msg.content as Anthropic.Beta.BetaContentBlockParam[];
    // The history keeps what the user saw, not the recommendation
    if (cut) content = [{ type: 'text', text: shown }, ...content.filter((b) => b.type !== 'text')];
    messages.push({ role: 'assistant', content });

    if (msg.stop_reason === 'refusal') { emit({ type: 'text', delta: '\nI cannot answer this request.' }); break; }
    if (msg.stop_reason === 'max_tokens') { emit({ type: 'text', delta: '\n(The answer was too long and was cut off)' }); break; }
    const tu = msg.content.find((b): b is Anthropic.Beta.BetaToolUseBlock => b.type === 'tool_use');
    if (!tu || msg.stop_reason !== 'tool_use') break;

    // Asking back: show the choices on the screen and end this turn. The next message from the user is the answer
    if (tu.name === ASK_TOOL.name) {
      const ask = normalizeAsk(tu.input as Record<string, unknown>);
      // POL-04: a question back to the user is an answer too
      if (firstRecommendation([ask.question ?? '', ...(ask.options ?? [])].join('\n'), strict) >= 0) {
        trace({ phase: 'policy', title: 'POL-04 - question replaced', detail: 'The question recommended a specific product, so it was not shown', status: 'block' });
        if (!cut) emit({ type: 'text', delta: POL04_FALLBACK });
        messages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tu.id, content: 'Not shown to the user: the question recommended a specific product. The user was told that no specific product can be recommended.' }] });
        break;
      }
      emit({ type: 'ask', ask });
      trace({ phase: 'response', title: `Asked back - ${ask.kind}`, detail: ask.question ?? '', status: 'ok', output: ask });
      messages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tu.id, content: 'The choices are shown on the screen. The next message from the user is the answer to this question.' }] });
      break;
    }

    const tool = toolByName(tu.name);
    const input = tu.input as Record<string, unknown>;
    if (!tool) { messages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tu.id, is_error: true, content: 'unknown tool' }] }); continue; }

    if (needsConsent(tool, input, state)) {
      const p = pendingFor(tool, input, state, tu.id, 'consent');
      trace({ phase: 'policy', title: 'POL-02 - blocked', detail: `${MEMBER_LABEL[p.memberId ?? '']} - no consent to act -> consent requested`, status: 'block' });
      trace({ phase: 'consent', title: `${p.summary.title} - waiting for an answer`, status: 'pending', source: 'Consent' });
      emit({ type: 'pending', pending: p });
      emit({ type: 'done', messages });
      return;
    }
    if (tool.kind === 'approve') {
      const p = pendingFor(tool, input, state, tu.id, 'approval');
      trace({ phase: 'policy', title: 'POL-01 - approval needed', detail: `${tool.name} needs approval from the requester before it runs`, status: 'warn' });
      trace({ phase: 'approval', title: `${p.summary.title} - waiting for approval`, status: 'pending', source: tool.source });
      emit({ type: 'pending', pending: p });
      emit({ type: 'done', messages });
      return;
    }
    const r = execTool(tool, input);
    messages.push({ role: 'user', content: [{ type: 'tool_result', tool_use_id: tu.id, content: r }] });
  }

  trace({ phase: 'response', title: 'Answer complete', status: 'ok', detail: (() => { const total = usage.input + usage.cacheWrite + usage.cacheRead; const hit = total ? Math.round((usage.cacheRead / total) * 100) : 0; return `LLM calls: ${usage.calls} - input ${total.toLocaleString()} tokens, cache hits ${usage.cacheRead.toLocaleString()} (${hit}%) - output ${usage.output.toLocaleString()} tokens - varies per run`; })(), output: { model: MODEL, ...usage } });
  const actions: SuggestedAction[] = [];
  if (sensitive && !executed.has('submit_claim') && (sensitiveTarget === 'parents' || sensitiveTarget === 'me' || sensitiveTarget === 'spouse')) {
    const who = sensitiveTarget === 'parents' ? 'my father' : sensitiveTarget === 'spouse' ? 'my spouse' : 'me';
    actions.push({ label: 'File the insurance claim now', prompt: `File a hospital stay insurance claim for ${who}` });
  }
  const firstItem = touched.map((id) => itemById(id)).find(Boolean);
  if (firstItem) {
    const memberId = { parent: 'parents', couple: 'me', child: 'first' }[firstItem.profile];
    actions.push({ label: 'See it in the checklist', href: `${CHECKLIST_URL}/member/${memberId}?item=${firstItem.id}` });
    actions.push({ label: 'Mark as done', prompt: `Mark this as done: ${firstItem.title}` });
  }
  if (actions.length) emit({ type: 'actions', actions });
  emit({ type: 'done', messages });
}
