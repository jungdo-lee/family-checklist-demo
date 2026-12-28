'use client';
import { useAgentStore, type UIMessage } from '@/store/useAgentStore';
import type { AgentEvent, AgentRequest, Outcome } from '@/lib/agent/events';
import type { FamilyState } from '@/lib/state';
import { diffState } from '@/lib/diff';
import { friendlyError } from '@/lib/errors';

let msgSeq = 0;
const mid = () => `m${Date.now()}${msgSeq++}`;

// The response stream in progress. Cut when the user presses 'Stop'.
let controller: AbortController | null = null;
export function stopStreaming() { controller?.abort(); }

async function call(body: AgentRequest, assistantId: string, auditId: string, pendingId?: string) {
  const s = useAgentStore.getState();
  s.setBusy(true);
  const ctrl = new AbortController();
  controller = ctrl;
  try {
    const res = await fetch('/api/agent', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctrl.signal });
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      let idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, idx).trim();
        buf = buf.slice(idx + 2);
        if (!line.startsWith('data: ')) continue;
        handle(JSON.parse(line.slice(6)) as AgentEvent, assistantId, auditId, pendingId);
      }
    }
  } catch (err) {
    // Stopping by the user is not an error. Keep the text received so far and mark it as stopped
    if (ctrl.signal.aborted) useAgentStore.getState().patchMessage(assistantId, { stopped: true, streaming: false });
    else useAgentStore.getState().patchMessage(assistantId, { error: err instanceof Error ? err.message : String(err), streaming: false });
  } finally {
    if (controller === ctrl) controller = null;
    useAgentStore.getState().patchMessage(assistantId, { streaming: false, status: undefined });
    useAgentStore.getState().setBusy(false);
  }
}

function handle(e: AgentEvent, assistantId: string, auditId: string, pendingId?: string) {
  const s = useAgentStore.getState();
  switch (e.type) {
    case 'trace': {
      s.pushTrace(e.step); s.appendAudit(auditId, e.step);
      const st = e.step;
      const status = st.phase === 'tool' ? `Checking ${st.source ?? 'info'}` : st.phase === 'intent' ? 'Understanding the request' : st.phase === 'policy' ? 'Checking safety rules' : st.phase === 'approval' || st.phase === 'consent' ? 'This needs checking' : undefined;
      s.patchMessage(assistantId, (m) => ({ steps: [...(m.steps ?? []), st], status: status ?? m.status }));
      break;
    }
    case 'text': s.patchMessage(assistantId, (m) => ({ text: m.text + e.delta, status: undefined })); break;
    case 'text_reset': s.patchMessage(assistantId, (m) => ({ text: '', note: m.text.trim() || m.note, status: 'Putting the findings together' })); break;
    case 'state': s.setFamily(e.state); break;
    case 'pending': s.patchMessage(assistantId, { pending: e.pending, pendingResolved: undefined, pendingOutcome: undefined }); break;
    case 'outcome': if (pendingId) s.patchMessage(pendingId, { pendingOutcome: e.outcome }); break;
    case 'ask': s.patchMessage(assistantId, { ask: e.ask }); break;
    case 'actions': s.patchMessage(assistantId, { actions: e.actions }); break;
    case 'done': s.setHistory(e.messages); break;
    case 'error': s.patchMessage(assistantId, (m) => ({ error: e.message, text: m.text })); break;
  }
}

export async function sendMessage(text: string) {
  const s = useAgentStore.getState();
  if (s.busy || !text.trim()) return;
  // Leave unanswered approval cards as they are. In the history the server records them as 'kept waiting', and the user can decide on the card later
  s.pushMessage({ id: mid(), role: 'user', text });
  const assistantId = mid();
  s.pushMessage({ id: assistantId, role: 'assistant', text: '', streaming: true, status: 'Understanding the request', retry: { text } });
  const auditId = s.beginAudit(text);
  await call({ text, chip: s.chip, state: s.family, messages: s.history }, assistantId, auditId);
}

export async function resolvePending(messageId: string, toolUseId: string, decision: 'approve' | 'reject', edits?: { amount?: number; member?: string }) {
  const s = useAgentStore.getState();
  if (s.busy) return;
  const before = s.family;
  s.patchMessage(messageId, { pendingResolved: decision, held: false, pendingOutcome: decision === 'approve' ? { status: 'processing', label: 'Processing' } : undefined, pendingDiff: undefined });
  const assistantId = mid();
  s.pushMessage({ id: assistantId, role: 'assistant', text: '', streaming: true, status: decision === 'approve' ? 'Going ahead' : 'Canceling', retry: { resume: { messageId, toolUseId, decision, edits } } });
  const auditId = s.beginAudit(decision === 'approve' ? '[Approve]' : '[Decline]');
  await call({ chip: s.chip, state: s.family, messages: s.history, resume: { toolUseId, decision, edits } }, assistantId, auditId, messageId);
  // If it ended without an outcome from the server, we do not know whether it ran. Do not call it a failure; offer 'Check result'first
  const after = useAgentStore.getState();
  const st = after.transcript.find((m) => m.id === messageId)?.pendingOutcome?.status;
  if (decision === 'approve' && (st === 'done' || st === 'accepted')) after.patchMessage(messageId, { pendingDiff: diffState(before, after.family), acceptedAt: st === 'accepted' ? Date.now() : undefined });
  if (decision === 'approve' && st === 'processing') {
    const err = after.transcript.find((m) => m.id === assistantId)?.error;
    after.patchMessage(messageId, { pendingOutcome: { status: 'unknown', label: 'Could not confirm the result', detail: err ? friendlyError(err) : 'The connection dropped before the result arrived. Press Check result to see whether it really ran.' } });
  }
}

// Edits the amount or target on the approval card. Replaces the same card with new content (does not run it)
export async function editPending(messageId: string, toolUseId: string, edits: { amount?: number; member?: string }) {
  const s = useAgentStore.getState();
  if (s.busy) return;
  s.patchMessage(messageId, { retry: undefined, error: undefined });
  await call({ chip: s.chip, state: s.family, messages: s.history, resume: { toolUseId, decision: 'edit', edits } }, messageId, s.beginAudit('[Edit]'));
}

// 'Decide later': folds the card and keeps it pending. On the next request, the server history records it as 'kept waiting'
export function holdPending(messageId: string, held: boolean) {
  useAgentStore.getState().patchMessage(messageId, { held });
}

// Attaches the result to a tool_use in the history. If it was already answered as 'kept waiting', adds it as a hidden note instead
function attachResult(history: unknown[], toolUseId: string, content: string): unknown[] {
  type Block = { type: string; id?: string; tool_use_id?: string };
  type Msg = { role: string; content: unknown };
  const h = history as Msg[];
  const i = h.findIndex((m) => m.role === 'assistant' && Array.isArray(m.content) && (m.content as Block[]).some((b) => b.type === 'tool_use' && b.id === toolUseId));
  if (i < 0) return history;
  const next = h[i + 1];
  const answered = next && next.role === 'user' && Array.isArray(next.content) && (next.content as Block[]).some((b) => b.type === 'tool_result' && b.tool_use_id === toolUseId);
  if (!answered && i === h.length - 1) return [...h, { role: 'user', content: [{ type: 'tool_result', tool_use_id: toolUseId, content }] }];
  return [...h, { role: 'user', content: [{ type: 'text', text: `[Approval card response - not visible to the user] Result: ${content}` }] }];
}

// Asks the server whether an approval really ran after the connection dropped. If it did, applies the result, state and history and returns true
export async function checkOutcome(messageId: string, toolUseId: string): Promise<boolean> {
  const s = useAgentStore.getState();
  const before = s.family;
  s.patchMessage(messageId, { pendingOutcome: { status: 'processing', label: 'Checking the result' } });
  try {
    const r = await fetch(`/api/agent/outcome?id=${encodeURIComponent(toolUseId)}`);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const e = (await r.json()) as { found: boolean; result?: string; outcome?: Outcome; state?: FamilyState; pending?: boolean };
    const s2 = useAgentStore.getState();
    if (e.found && e.pending) {
      s2.patchMessage(messageId, { pendingOutcome: { status: 'unknown', label: 'Could not confirm the result', detail: 'The server started this approval but has no saved result. It will not run again.' } });
      return false;
    }
    if (e.found && e.outcome && e.result) {
      if (e.state) s2.setFamily(e.state);
      s2.setHistory(attachResult(s2.history, toolUseId, e.result));
      s2.patchMessage(messageId, { pendingOutcome: e.outcome, pendingDiff: e.state ? diffState(before, e.state) : undefined, acceptedAt: e.outcome.status === 'accepted' ? Date.now() : undefined });
      return true;
    }
    s2.patchMessage(messageId, { pendingOutcome: { status: 'failed', label: 'Not executed', detail: 'The server has no record of it running. Check the details and run it again.', retry: 'execute' } });
    return false;
  } catch (err) {
    useAgentStore.getState().patchMessage(messageId, { pendingOutcome: { status: 'unknown', label: 'Could not confirm the result', detail: 'Could not check the result. Please press again in a moment.' } });
    return false;
  }
}

// Does not run anything; only asks for the answer again from the current history
async function regenerate(resume: NonNullable<UIMessage['retry']>['resume'] & {}) {
  const s = useAgentStore.getState();
  const assistantId = mid();
  s.pushMessage({ id: assistantId, role: 'assistant', text: '', streaming: true, status: 'Writing the answer', retry: { resume } });
  await call({ chip: s.chip, state: s.family, messages: s.history }, assistantId, s.beginAudit('[Get the answer again]'));
}

export async function retryMessage(m: UIMessage) {
  const s = useAgentStore.getState();
  if (s.busy || !m.retry) return;
  // Removes the failed assistant bubble and sends the same request again
  useAgentStore.setState({ transcript: s.transcript.filter((x) => x.id !== m.id) });
  if (m.retry.text) {
    const s2 = useAgentStore.getState();
    const assistantId = mid();
    s2.pushMessage({ id: assistantId, role: 'assistant', text: '', streaming: true, status: 'Understanding the request', retry: { text: m.retry.text } });
    await call({ text: m.retry.text, chip: s2.chip, state: s2.family, messages: s2.history }, assistantId, s2.beginAudit(m.retry.text));
  } else if (m.retry.resume) {
    // Tells a retry of the action apart from regenerating the answer. If a result already exists, only the answer is fetched again
    const r = m.retry.resume;
    const o = useAgentStore.getState().transcript.find((x) => x.id === r.messageId)?.pendingOutcome;
    const st = o?.status;
    if (st === 'failed' && o?.retry === 'execute') await resolvePending(r.messageId, r.toolUseId, r.decision, r.edits);
    else if (st === 'accepted' || st === 'done' || st === 'failed') await regenerate(r);
    else if (st === 'unknown') { if (await checkOutcome(r.messageId, r.toolUseId)) await regenerate(r); }
    else {
      useAgentStore.getState().patchMessage(r.messageId, { pendingResolved: undefined, pendingOutcome: undefined });
      await resolvePending(r.messageId, r.toolUseId, r.decision, r.edits);
    }
  }
}
