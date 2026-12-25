'use client';
import { useEffect, useState } from 'react';
import { Check, Play, RotateCcw, Wrench } from 'lucide-react';

// Replays, step by step, how an external AI assistant calls Family Check over MCP (not a recording).
// Tool names and flow match the real /api/mcp (consent -> approval -> wait_for_approval -> result)
type Step =
  | { side: 'chat'; kind: 'user' | 'assistant'; text: string }
  | { side: 'chat'; kind: 'tool'; text: string }
  | { side: 'app'; text: string; sub: string };

const STEPS: Step[] = [
  { side: 'chat', kind: 'user', text: 'File an insurance claim for my father\'s hospital stay' },
  { side: 'chat', kind: 'tool', text: 'submit_claim -> consentRequired (the parents must consent)' },
  { side: 'chat', kind: 'assistant', text: 'I am sorry to hear your father is in the hospital. The claim is in his name, so his consent comes first. A consent card is showing in the Family Check Agent app.' },
  { side: 'chat', kind: 'tool', text: 'wait_for_approval(token)' },
  { side: 'app', text: 'Consent from the parents', sub: 'Consent for the parents on the external request card' },
  { side: 'app', text: 'Requester approval', sub: 'File insurance claim - estimated 820,000 KRW - Check and go ahead' },
  { side: 'chat', kind: 'tool', text: 'approved -> claimNo CL-2026-1008-XXXX - under review' },
  { side: 'chat', kind: 'assistant', text: 'The insurance claim was received. The receipt number is CL-2026-1008-XXXX, the estimated amount is 820,000 KRW, and it is paid within 3 business days.' },
];

export function ExternalReplay() {
  const [shown, setShown] = useState(0);
  const [run, setRun] = useState(0);
  useEffect(() => {
    setShown(0);
    const t = setInterval(() => setShown((n) => (n >= STEPS.length ? n : n + 1)), 1400);
    return () => clearInterval(t);
  }, [run]);
  const visible = STEPS.slice(0, shown);
  const chat = visible.filter((s): s is Extract<Step, { side: 'chat' }> => s.side === 'chat');
  const app = visible.filter((s): s is Extract<Step, { side: 'app' }> => s.side === 'app');
  return (
    <section className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-[16px] font-bold">How an action from an external assistant flows</h2>
          <p className="keep-all mt-1 text-[12px] text-[#777]">A step-by-step replay of a real connection (not a recording). The chat happens in the external assistant; consent and approval happen in the Family Check Agent app.</p>
        </div>
        <button onClick={() => setRun((r) => r + 1)} className="flex shrink-0 items-center gap-1 rounded-lg border border-[#DDD] px-2.5 py-1.5 text-[12px] font-semibold">
          {shown >= STEPS.length ? <><RotateCcw size={13} /> Replay</> : <><Play size={13} /> From the start</>}
        </button>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-[3fr_2fr]">
        <div className="min-h-[280px] rounded-xl border border-[#E2DFD8] bg-[#FAFAF8] p-3">
          <p className="text-[11px] font-semibold text-[#999]">External AI assistant (Claude, ChatGPT, Muse and others)</p>
          <div className="mt-2 space-y-2">
            {chat.map((s, i) => s.kind === 'user' ? (
              <div key={i} className="anim-rise flex justify-end"><p className="keep-all max-w-[85%] rounded-2xl rounded-br-md bg-ink px-3 py-2 text-[13px] text-white">{s.text}</p></div>
            ) : s.kind === 'tool' ? (
              <p key={i} className="anim-rise flex items-center gap-1.5 font-mono text-[11px] text-[#2B5AB5]"><Wrench size={11} className="shrink-0" />{s.text}</p>
            ) : (
              <p key={i} className="anim-rise keep-all max-w-[92%] rounded-2xl rounded-tl-md bg-white px-3 py-2 text-[13px] shadow-[0_1px_2px_rgba(0,0,0,0.06)]">{s.text}</p>
            ))}
          </div>
        </div>
        <div className="min-h-[160px] rounded-xl bg-ink p-3 text-white">
          <p className="text-[11px] font-semibold text-white/50">Family Check Agent app - Agent Gateway</p>
          <div className="mt-2 space-y-2">
            {app.length === 0 && <p className="text-[12px] text-white/40">A card appears here when the assistant requests an action.</p>}
            {app.map((s, i) => (
              <div key={i} className="anim-rise rounded-lg bg-white/10 p-2.5">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold"><Check size={13} className="text-[#9FE1B3]" />{s.text}</p>
                <p className="keep-all mt-0.5 text-[11px] text-white/60">{s.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
