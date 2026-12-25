import Anthropic from '@anthropic-ai/sdk';
import { runAgent } from '@/lib/agent/run';
import { createHash } from 'node:crypto';
import type { AgentEvent, AgentRequest } from '@/lib/agent/events';
import { guide } from '@/lib/guide';
import { loadCachedAnswer, saveCachedAnswer } from '@/lib/mcp/store';

const GUIDE_QUESTIONS = new Set(guide.map((g) => g.question));
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
// Cache only when a sample question is asked in a new chat. The same family state, target chip and deployment give the same answer
function cacheKey(body: AgentRequest) {
  if (!body.text || body.resume || (body.messages?.length ?? 0) > 0 || !GUIDE_QUESTIONS.has(body.text.trim())) return null;
  const v = process.env.VERCEL_DEPLOYMENT_ID ?? 'dev';
  return createHash('sha256').update(JSON.stringify([v, body.text.trim(), body.chip, body.state])).digest('hex').slice(0, 40);
}
// Never cache answers that contain pending approvals, state changes or results (approval tokens must not be shared between visitors)
const cacheable = (events: AgentEvent[]) => events.some((e) => e.type === 'done') && !events.some((e) => ['pending', 'state', 'outcome', 'error'].includes(e.type));

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(request: Request) {
  const body = (await request.json()) as AgentRequest;
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (e: AgentEvent) => controller.enqueue(encoder.encode(`data: ${JSON.stringify(e)}\n\n`));
      const sink: { messages?: unknown[]; dirty?: boolean } = {};
      const key = cacheKey(body);
      const recorded: AgentEvent[] = [];
      const emit = (e: AgentEvent) => { if (key) recorded.push(e); send(e); };
      try {
        const cached = key ? ((await loadCachedAnswer(key)) as AgentEvent[] | null) : null;
        if (cached) {
          send({ type: 'trace', step: { id: `cache${Date.now()}`, phase: 'response', title: 'Replayed from cache', detail: 'Reuses the first answer to the same question, no LLM call', status: 'ok', source: 'Cache' } });
          for (const e of cached) { send(e); if (e.type === 'text') await sleep(12); }
          return;
        }
        if (!process.env.ANTHROPIC_API_KEY) throw new Error('ANTHROPIC_API_KEY is not set. Check .env.local or the environment variables of your deployment.');
        await runAgent(body, emit, sink);
        if (key && cacheable(recorded)) await saveCachedAnswer(key, recorded).catch(() => {});
      } catch (err) {
        let message = 'Unknown error';
        if (err instanceof Anthropic.AuthenticationError) message = 'The API key is not valid.';
        else if (err instanceof Anthropic.RateLimitError) message = 'Too many requests. Please try again in a moment.';
        else if (err instanceof Anthropic.APIError) message = `API error ${err.status}: ${err.message}`;
        else if (err instanceof Error) message = err.message;
        emit({ type: 'error', message });
        // If something was executed, return the history that holds its result; otherwise return the history from before the request (avoids duplicates on retry)
        emit({ type: 'done', messages: (sink.dirty ? sink.messages : body.messages) ?? [] });
      } finally {
        controller.close();
      }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' } });
}
