// Gateway for external agents (MCP): reads run at once, actions take two steps with an approval token. For the parents, a consent token comes first.
import { toolByName, type ToolDef } from '../tools';
import { prePolicy } from '../gateway/policy';
import { classifyIntent } from '../gateway/intent';
import { MEMBER_LABEL } from '../gateway/identity';
import type { TraceStep } from '../agent/events';
import { appendAudit, claimExecution, loadPending, loadState, updatePending, updateState, type PendingAction } from './store';

let seq = 0;
const sid = () => `x${Date.now()}${seq++}`;
const token = () => `tk_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

function needsConsent(tool: ToolDef, input: Record<string, unknown>, consents: Record<string, { execute: boolean }>) {
  if (tool.kind !== 'approve' || tool.name === 'request_consent') return false;
  const t = tool.target?.(input);
  return !!t && t !== 'me' && !consents[t]?.execute;
}

export interface CallResult { ok: boolean; result?: unknown; approvalRequired?: PendingAction; consentRequired?: PendingAction; error?: string }

export async function callTool(name: string, input: Record<string, unknown>, client = 'external-agent'): Promise<CallResult> {
  const tool = toolByName(name);
  if (!tool) return { ok: false, error: `unknown tool ${name}` };
  const state = await loadState();
  const steps: TraceStep[] = [];
  const trace = (s: Omit<TraceStep, 'id'>) => steps.push({ id: sid(), ...s });
  const target = tool.target?.(input);
  trace({ phase: 'identity', title: `External agent (${client}) -> requester me (Kim Minjun)${target ? ` -> Target ${MEMBER_LABEL[target] ?? target}` : ''}`, status: 'ok', source: 'MCP' });
  const intent = classifyIntent(`${name} ${JSON.stringify(input)}`);
  trace({ phase: 'intent', title: `Direct tool call - ${name}`, detail: intent.guideId ? `Similar to guide ${intent.guideId}` : 'The external agent chose the tool', status: 'ok', source: 'MCP' });
  const decisions = prePolicy(JSON.stringify(input), intent, target ?? 'family', state);
  for (const d of decisions) trace({ phase: 'policy', title: `${d.rule} - ${d.result === 'allow' ? 'passed' : d.result === 'warn' ? 'caution' : 'Blocked'}`, detail: d.detail, status: d.result === 'allow' ? 'ok' : d.result });
  const auditId = `a${Date.now()}`;
  const finish = async (extra: Omit<TraceStep, 'id'>) => { trace(extra); await appendAudit({ id: auditId, at: new Date().toISOString(), source: 'external-agent', client, request: `${name} ${JSON.stringify(input)}`, steps }); };

  if (needsConsent(tool, input, state.consents)) {
    const p: PendingAction = { token: token(), kind: 'consent', tool: name, input, memberId: target, summary: tool.approval?.(input, state), createdAt: new Date().toISOString(), auditId, client, status: 'pending' };
    await updatePending((all) => ({ ...all, [p.token]: p }));
    await finish({ phase: 'consent', title: `${MEMBER_LABEL[target!]} - consent to act needed, token issued`, detail: `grant_consent("${p.token}") handles the consent (demo)`, status: 'pending', source: 'Consent' });
    return { ok: true, consentRequired: p };
  }
  if (tool.kind === 'approve') {
    const p: PendingAction = { token: token(), kind: 'approval', tool: name, input, memberId: target, summary: tool.approval?.(input, state), createdAt: new Date().toISOString(), auditId, client, status: 'pending' };
    await updatePending((all) => ({ ...all, [p.token]: p }));
    await finish({ phase: 'approval', title: `${(p.summary as { title?: string })?.title ?? name} - waiting for requester approval, token issued`, detail: `After the user confirms, confirm_action("${p.token}")`, status: 'pending', source: tool.source });
    return { ok: true, approvalRequired: p };
  }
  const t0 = Date.now();
  // A tool that changes the state runs on the latest state, inside the write queue. Reads do not write
  let out = tool.kind === 'read' ? tool.run(input, state) : undefined!;
  if (tool.kind !== 'read') await updateState((cur) => { out = tool.run(input, cur); return out.state ?? cur; });
  if (decisions.some((d) => d.rule === 'POL-05') && (name === 'get_checklist' || name === 'search_checklist')) {
    const r = out.result as { items?: { category: string }[] } | { category: string }[];
    if (Array.isArray(r)) out.result = r.filter((i) => i.category !== 'Estate');
    else if (r && Array.isArray(r.items)) { r.items = r.items.filter((i) => i.category !== 'Estate'); (r as { total?: number }).total = r.items.length; }
    trace({ phase: 'policy', title: 'POL-05 - applied', detail: 'Estate items left out', status: 'warn' });
  }
  await finish({ phase: 'tool', title: name, detail: tool.kind === 'read' ? 'Read' : 'Applied immediately', status: 'ok', ms: Date.now() - t0, source: tool.source, input, output: out.result });
  return { ok: true, result: out.result };
}

export interface ResolveResult { ok: boolean; status: 'approved' | 'rejected' | 'unknown'; kind?: 'consent' | 'approval'; result?: unknown; next?: PendingAction; error?: string }

// Handling shared by the approval card in the app and the MCP confirm_action. Records are not deleted; the status changes so the assistant can look up the result.
export async function resolvePending(tk: string, decision: 'approve' | 'reject', via = 'app'): Promise<ResolveResult> {
  const pending = await loadPending();
  const p = pending[tk];
  if (!p) return { ok: false, status: 'unknown', error: 'The token is not valid or has expired. Please request the action again.' };
  if (p.status && p.status !== 'pending') return { ok: true, status: p.status, kind: p.kind, result: p.result, next: p.next ? pending[p.next.token] : undefined };
  const tool = toolByName(p.tool)!;
  const client = p.client ?? 'external-agent';
  const steps: TraceStep[] = [];
  const trace = (s: Omit<TraceStep, 'id'>) => steps.push({ id: sid(), ...s });
  const label = (p.summary as { title?: string })?.title ?? p.tool;
  if (decision === 'reject') {
    await updatePending((all) => ({ ...all, [tk]: { ...p, status: 'rejected', resolvedAt: new Date().toISOString() } }));
    trace({ phase: p.kind === 'consent' ? 'consent' : 'approval', title: `${label} - declined (${via === 'app' ? 'Family Check Agent app' : 'external agent'})`, status: 'block', source: tool.source });
    await appendAudit({ id: `a${Date.now()}`, at: new Date().toISOString(), source: 'external-agent', client, request: `reject ${p.tool}`, steps });
    return { ok: true, status: 'rejected', kind: p.kind };
  }
  if (p.kind === 'consent') {
    await updateState((cur) => ({ ...cur, consents: { ...cur.consents, [p.memberId!]: { read: true, execute: true } } }));
    trace({ phase: 'consent', title: `${MEMBER_LABEL[p.memberId!]} - consent to act granted (${via === 'app' ? 'Family Check Agent app' : 'external agent'})`, status: 'ok', source: 'Consent' });
    await appendAudit({ id: `a${Date.now()}`, at: new Date().toISOString(), source: 'external-agent', client, request: `grant_consent ${p.tool}`, steps });
    // After consent, the original tool goes through the approval step again -> a new approval card
    const again = await callTool(p.tool, p.input, client);
    const nextP = again.approvalRequired;
    await updatePending((all) => ({ ...all, [tk]: { ...p, status: 'approved', resolvedAt: new Date().toISOString(), result: { consentGranted: true, memberId: p.memberId }, next: nextP ? { token: nextP.token, kind: 'approval', summary: nextP.summary } : undefined } }));
    return { ok: true, status: 'approved', kind: 'consent', result: { consentGranted: true }, next: nextP };
  }
  // Only the call that claims the token runs the tool. A call that arrives while it runs gets no result and runs nothing
  if (!(await claimExecution(tk, { at: new Date().toISOString() }))) return { ok: false, status: 'unknown', kind: 'approval', error: 'This token is already being processed. Nothing ran again. Check the result in a moment.' };
  trace({ phase: 'approval', title: `${label} - approved (${via === 'app' ? 'Family Check Agent app' : 'external agent'})`, status: 'ok', source: tool.source });
  const t0 = Date.now();
  // The tool runs on the latest state, inside the write queue, so two approvals at the same moment both land
  let out: ReturnType<ToolDef['run']> = undefined!;
  await updateState((cur) => { out = tool.run(p.input, cur); return out.state ?? cur; });
  trace({ phase: 'tool', title: p.tool, detail: 'run after approval', status: out.warning ? 'warn' : 'ok', ms: Date.now() - t0, source: tool.source, input: p.input, output: out.result });
  await appendAudit({ id: `a${Date.now()}`, at: new Date().toISOString(), source: 'external-agent', client, request: `confirm ${p.tool}`, steps });
  await updatePending((all) => ({ ...all, [tk]: { ...p, status: 'approved', resolvedAt: new Date().toISOString(), result: out.result } }));
  return { ok: true, status: 'approved', kind: 'approval', result: out.result };
}

export async function confirmAction(tk: string, client = 'external-agent'): Promise<CallResult> {
  const r = await resolvePending(tk, 'approve', client);
  if (!r.ok) return { ok: false, error: r.error };
  if (r.kind === 'consent') return r.next ? { ok: true, result: { consentGranted: true }, approvalRequired: r.next } : { ok: true, result: r.result };
  return { ok: true, result: r.result };
}

export async function getPendingStatus(tk: string) {
  const pending = await loadPending();
  const p = pending[tk];
  if (!p) return null;
  return { token: p.token, kind: p.kind, status: p.status ?? 'pending', summary: p.summary, result: p.result, next: p.next ? pending[p.next.token] ?? p.next : undefined };
}

export async function listOpenPending(maxAgeMs = 0) {
  const pending = await loadPending(maxAgeMs);
  return Object.values(pending).filter((p) => !p.status || p.status === 'pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
