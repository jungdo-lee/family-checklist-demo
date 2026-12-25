import { AGENT_URL } from '@/lib/config';
import { createMcpHandler } from 'mcp-handler';
import { z } from 'zod';
import { tools } from '@/lib/tools';
import { callTool, confirmAction, getPendingStatus } from '@/lib/mcp/gateway';
import { loadState, resetAll, storageMode } from '@/lib/mcp/store';
import { STAGES } from '@/lib/data/types';
import { allMembers } from '@/lib/state';
import { buildBriefing } from '@/lib/mcp/briefing';

export const runtime = 'nodejs';
export const maxDuration = 60;

// Converts a tool's JSON schema (a limited subset) to zod
type JS = { type?: string | string[]; enum?: unknown[]; description?: string; items?: JS; anyOf?: JS[]; properties?: Record<string, JS>; required?: string[] };
function toZod(s: JS): z.ZodTypeAny {
  if (s.anyOf) {
    const nonNull = s.anyOf.find((x) => x.type !== 'null')!;
    return toZod(nonNull).nullable().describe(s.description ?? '');
  }
  const types = Array.isArray(s.type) ? s.type : [s.type ?? 'string'];
  const base = types.find((t) => t !== 'null') ?? 'string';
  let zt: z.ZodTypeAny;
  if (s.enum) zt = z.enum((s.enum.filter((v) => v !== null) as string[]) as [string, ...string[]]);
  else if (base === 'integer' || base === 'number') zt = z.number();
  else if (base === 'array') zt = z.array(toZod(s.items ?? { type: 'string' }));
  else if (base === 'object') zt = z.object(Object.fromEntries(Object.entries(s.properties ?? {}).map(([k, v]) => [k, toZod(v)])));
  else zt = z.string();
  if (types.includes('null')) zt = zt.nullable();
  return zt.describe(s.description ?? '');
}
function shapeOf(schema: Record<string, unknown>) {
  const props = (schema as JS).properties ?? {};
  return Object.fromEntries(Object.entries(props).map(([k, v]) => [k, toZod(v)]));
}

const APP_URL = AGENT_URL;
// Who approves: 'assistant' = confirm_action after consent in the assistant chat, 'app' = only on the card in the Family Check Agent app, 'either' = both allowed (whichever is handled first wins)
const APPROVAL_MODE = (process.env.APPROVAL_MODE ?? 'either') as 'assistant' | 'app' | 'either';
const text = (v: unknown) => ({ content: [{ type: 'text' as const, text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) }] });
// Adds approval instructions to responses that need approval or consent
function withApprovalGuide(r: Awaited<ReturnType<typeof callTool>>) {
  const p = r.approvalRequired ?? r.consentRequired;
  if (!p) return r;
  const what = r.consentRequired ? 'family consent' : 'requester approval';
  const needs = r.consentRequired ? 'family consent' : 'approval from the requester';
  const confirmTool = r.consentRequired ? 'grant_consent' : 'confirm_action';
  const inChat = `Show the user the summary (what will run) and ask "Shall I go ahead?". If they explicitly agree, call ${confirmTool}("${p.token}"). Then tell the user the result (receipt number, amount, status) exactly as returned.`;
  const inApp = `Show the user the summary and say "There is a new ${what} card in the Family Check Agent app. Please check it there (${APP_URL})", then wait for the result with wait_for_approval("${p.token}").`;
  const howToProceed = APPROVAL_MODE === 'assistant'
    ? `This action needs ${needs} first. ${inChat}`
    : APPROVAL_MODE === 'app'
      ? `This action needs ${needs} first. ${inApp} When the result arrives, pass it on to the user as is. ${confirmTool} must not be used.`
      : `This action needs ${needs} first. By default, handle it in the chat: ${inChat} If the user says they will approve in the app: ${inApp} Whichever is handled first takes effect.`;
  return { ...r, approvalMode: APPROVAL_MODE, approveIn: `${APP_URL}/?approve=${p.token}`, howToProceed };
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const handler = createMcpHandler(
  (server) => {
    for (const t of tools) {
      const extra = t.kind === 'approve'
        ? ' [Needs approval] Calling this does not run it right away; it returns an approval token (approvalRequired). Show the user the summary, get their consent, then call confirm_action(token) to run it. If consentRequired comes back, family consent is needed first (grant_consent).'
        : t.kind === 'write' ? ' [Applies immediately] This change can be undone, so it runs without approval.' : '';
      server.registerTool(t.name, { description: `${t.description}${extra}`, inputSchema: shapeOf(t.input_schema) }, async (input) => text(withApprovalGuide(await callTool(t.name, input as Record<string, unknown>))));
    }
    server.registerTool('wait_for_approval', {
      description: 'Waits for the approval or consent result of a token returned by an action tool (up to 45 seconds). Returns the result (receipt number, amount, status) if the user approves in the Family Check Agent app, rejected if they decline, or still_pending if there is no answer yet. On still_pending, ask the user again to approve in the app and call this once more. When a consent token is approved, next holds a new approval token, so wait again with that token.',
      inputSchema: { token: z.string().describe('approvalRequired.token or consentRequired.token') },
    }, async ({ token }) => {
      const deadline = Date.now() + 45000;
      while (Date.now() < deadline) {
        const st = await getPendingStatus(token);
        if (!st) return text({ status: 'unknown', error: 'The token was not found. Please request the action again.' });
        if (st.status === 'approved') return text({ status: 'approved', kind: st.kind, result: st.result, next: st.next ? { token: st.next.token, kind: st.next.kind, summary: st.next.summary, howToProceed: 'Consent is complete. An approval card is now showing in the app, so call wait_for_approval again with next.token.' } : undefined, tellUser: st.kind === 'consent' ? 'Family consent is complete. The requester still has to approve.' : 'Approved in the app and executed. Pass the result below on to the user as is.' });
        if (st.status === 'rejected') return text({ status: 'rejected', kind: st.kind, tellUser: 'The user chose not to go ahead in the app. Nothing was executed.' });
        await sleep(3000);
      }
      return text({ status: 'still_pending', token, approveIn: `${APP_URL}/?approve=${token}`, tellUser: 'Not approved in the app yet. Ask the user to check the approval card in the Family Check Agent app, then wait again.' });
    });
    server.registerTool('confirm_action', {
      description: 'Confirms and runs an action with its approval token. Call it only after showing the user the summary (what will run) and getting explicit consent to "Shall I go ahead?". If the user says they will approve in the app, use wait_for_approval instead.',
      inputSchema: { token: z.string().describe('approvalRequired.token') },
    }, async ({ token }) => text(withApprovalGuide(await confirmAction(token))));
    server.registerTool('grant_consent', {
      description: 'Handles consent from a family member (for example the parents) to act on their behalf (demo: the message consent is treated as approved at once). Show the user whose consent is needed, get their agreement, then pass consentRequired.token. After consent, the original request still goes through the approval step (approvalRequired).',
      inputSchema: { token: z.string().describe('consentRequired.token') },
    }, async ({ token }) => text(withApprovalGuide(await confirmAction(token))));
    server.registerTool('get_briefing', {
      description: 'Call this first when a conversation starts. Returns the same briefing as the Family Check Agent home screen (greeting, tasks this week, heads-up, suggested questions). Show the returned text to the user as is; do not summarize or change it. The quoted sentence after each task is a request the user can say word for word.',
      inputSchema: {},
    }, async () => text(buildBriefing(await loadState())));
    server.registerTool('get_demo_overview', {
      description: 'Overview of the Family Check demo: family members, life stages, consent status and available flows. Good to call first when a conversation starts.',
      inputSchema: {},
    }, async () => {
      const state = await loadState();
      return text({
        service: 'Family Check Agent (an assistant that takes care of family to-dos) demo. All data and results are mocks.',
        today: '2026-10-08',
        requester: 'Kim Minjun (me)',
        family: allMembers(state).map((m) => ({ id: m.id, chip: m.chip, name: m.name, stage: STAGES[m.profile][m.currentStage], consent: state.consents[m.id] })),
        briefing: buildBriefing(state).text,
        howTo: ['Show the get_briefing text as is in the first reply', 'Call read tools directly', 'Action tools return approvalRequired -> point the user to the approval in the app -> wait_for_approval(token) -> pass on the result', 'Actions for the parents return consentRequired -> family consent in the app -> wait_for_approval again with the next token', 'In replies, hide tool names and item ids; use titles and plain status words'],
        storage: storageMode(),
      });
    });
    server.registerTool('reset_demo', { description: 'Resets the demo state and the external audit log.', inputSchema: {} }, async () => { await resetAll(); return text({ ok: true }); });
  },
  {
    serverInfo: { name: 'family-check-agent', version: '0.1.0' },
    instructions: 'This is the Family Check Agent demo (an assistant that takes care of family to-dos). When the user connects this server or mentions Family Check, call get_briefing first and show its text as is (do not summarize). Answer later questions with the read tools. Action tools do not run right away; they return approvalRequired (or consentRequired when the target is the parents). Follow the howToProceed inside: by default, show the summary in the chat, call confirm_action / grant_consent once the user explicitly agrees, and pass on the result (receipt number, amount, status) as is. If the user says they will approve in the app, wait with wait_for_approval. The same card is also shown in the Family Check Agent app, so either side can handle it. Do not use tool names or item ids in replies; use item titles and plain status words only. All data and results are mocks.',
    verboseLogs: false,
  },
);

export { handler as GET, handler as POST, handler as DELETE };
