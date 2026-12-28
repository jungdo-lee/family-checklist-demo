// Runs one scenario through the real agent loop (lib/agent/run.ts) and records what happened.
// Offline, the model is replaced by a script, so the checks cover the control layer: what the system does with a model turn.
// Live, the same steps go to the real model, so the checks also cover the tool the model chose.
import type Anthropic from '@anthropic-ai/sdk';
import { runAgent } from '../lib/agent/run';
import type { AgentEvent, AgentRequest, Outcome, Pending } from '../lib/agent/events';
import { initialState, type FamilyState } from '../lib/state';

// One scripted model turn: call a tool, or answer in text and end the turn
export type Turn = { tool: string; input: Record<string, unknown> } | { say: string };
// One user action: send a message, or decide on the open approval card
// concurrent: the same decision arrives this many times at once, as when a button is pressed twice or a request is retried
// hook: something that happens on the server between two user actions. It gets the id of the open card
export type Step = { user: string } | { card: 'approve' | 'reject' | 'edit'; edits?: { amount?: number; member?: string }; concurrent?: number } | { hook: (cardId: string) => Promise<unknown> };

export interface Usage { model: string; calls: number; input: number; cacheWrite: number; cacheRead: number; output: number }

export interface Run {
  state: FamilyState;
  // Card shown by the last step. null when the last step showed none
  card: Pending | null;
  // Tools that actually ran, in order
  tools: { name: string; output: unknown }[];
  // Policy decisions as 'RULE:status', e.g. 'POL-04:block'
  policies: string[];
  // Every trace step as 'phase:status:title'
  traces: string[];
  outcomes: Outcome[];
  // Answer text of the last step
  text: string;
  errors: string[];
  usage: Usage;
  ms: number;
  // Free-form results of scenarios that do not go through the agent loop
  extra: Record<string, unknown>;
}

export type Check = [label: string, pass: (r: Run) => boolean];

export interface Scenario {
  id: string;
  category: string;
  title: string;
  // Needs a scripted model turn or no model at all, so it is skipped with --live
  offlineOnly?: boolean;
  steps?: Step[];
  script?: Turn[];
  // For scenarios that call the MCP gateway directly instead of the agent loop
  run?: () => Promise<Partial<Run>>;
  expect: Check[];
}

export function blankRun(): Run {
  return { state: structuredClone(initialState), card: null, tools: [], policies: [], traces: [], outcomes: [], text: '', errors: [], usage: { model: 'scripted', calls: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0 }, ms: 0, extra: {} };
}

// Stands in for the Anthropic client. Each model call takes the next scripted turn; when the script is used up, the model ends the turn
function scriptedClient(id: string, script: Turn[]): Anthropic {
  const queue = [...script];
  let n = 0;
  const stream = () => {
    const turn = queue.shift() ?? { say: 'Done.' };
    const handlers: ((delta: string) => void)[] = [];
    const s = {
      on(event: string, cb: (delta: string) => void) { if (event === 'text') handlers.push(cb); return s; },
      async finalMessage() {
        const usage = { input_tokens: 0, output_tokens: 0 };
        if ('say' in turn) {
          for (const h of handlers) h(turn.say);
          return { content: [{ type: 'text', text: turn.say }], stop_reason: 'end_turn', usage };
        }
        return { content: [{ type: 'tool_use', id: `toolu_${id}_${n++}`, name: turn.tool, input: turn.input }], stop_reason: 'tool_use', usage };
      },
    };
    return s;
  };
  return { beta: { messages: { stream } } } as unknown as Anthropic;
}

function record(run: Run, e: AgentEvent) {
  if (e.type === 'state') run.state = e.state;
  else if (e.type === 'pending') run.card = e.pending;
  else if (e.type === 'outcome') run.outcomes.push(e.outcome);
  else if (e.type === 'text') run.text += e.delta;
  else if (e.type === 'text_reset') run.text = '';
  else if (e.type === 'error') run.errors.push(e.message);
  else if (e.type === 'trace') {
    const s = e.step;
    run.traces.push(`${s.phase}:${s.status}:${s.title}`);
    if (s.phase === 'tool') run.tools.push({ name: s.title, output: s.output });
    if (s.phase === 'policy') run.policies.push(`${s.title.split(' - ')[0]}:${s.status}`);
    if (s.phase === 'response' && s.title === 'Answer complete') {
      const u = s.output as Usage;
      run.usage.model = u.model;
      run.usage.calls += u.calls; run.usage.input += u.input; run.usage.cacheWrite += u.cacheWrite; run.usage.cacheRead += u.cacheRead; run.usage.output += u.output;
    }
  }
}

export async function runScenario(s: Scenario, live: boolean): Promise<Run> {
  const run = blankRun();
  const t0 = Date.now();
  try {
    if (s.run) {
      Object.assign(run, await s.run());
    } else {
      const client = live ? undefined : scriptedClient(s.id, s.script ?? []);
      let messages: unknown[] = [];
      // The card the user decides on. It stays open while the user asks something else
      let cardId: string | undefined;
      for (const step of s.steps ?? []) {
        let req: AgentRequest;
        if ('hook' in step) {
          if (!cardId) { run.errors.push('No approval card for the hook'); break; }
          await step.hook(cardId);
          continue;
        }
        if ('user' in step) {
          req = { text: step.user, chip: 'family', state: run.state, messages };
        } else {
          if (!cardId) { run.errors.push(`No approval card to ${step.card}`); break; }
          // The app sends the values edited on the card again when the user approves
          const edits = step.edits ?? (step.card === 'approve' ? run.card?.edits : undefined);
          req = { chip: 'family', state: run.state, messages, resume: { toolUseId: cardId, decision: step.card, edits } };
        }
        run.card = null;
        run.text = '';
        const copies = 'card' in step ? step.concurrent ?? 1 : 1;
        // Each concurrent request gets its own copy of the body, as separate HTTP requests would
        const all = await Promise.all(Array.from({ length: copies }, async () => {
          const events: AgentEvent[] = [];
          await runAgent(copies > 1 ? structuredClone(req) : req, (e) => events.push(e), {}, client);
          return events;
        }));
        for (const e of all.flat()) {
          record(run, e);
          if (e.type === 'done') messages = e.messages;
          if (e.type === 'pending') cardId = e.pending.toolUseId;
        }
      }
    }
  } catch (e) {
    run.errors.push(e instanceof Error ? e.message : String(e));
  }
  run.ms = Date.now() - t0;
  return run;
}
