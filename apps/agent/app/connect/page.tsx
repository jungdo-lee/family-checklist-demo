'use client';
import { useEffect, useState } from 'react';
import { Check, Copy, Globe } from 'lucide-react';
import { AGENT_URL } from '@/lib/config';
import { Header } from '@/components/Header';
import { DemoNotice } from '@/components/DemoNotice';
import { ExternalReplay } from '@/components/ExternalReplay';

const URL_MCP = `${AGENT_URL}/api/mcp`;
const MUSE_PROMPT = `Connect to this MCP server: ${URL_MCP} (streamable HTTP, no authentication). Once connected, call the get_briefing tool and show me the briefing as is.`;

const CLIENTS = [
  { name: 'Claude.ai', steps: ['Settings -> Connectors -> Add custom connector', `For the URL, enter ${URL_MCP}`, 'Authentication: none -> Save', 'Turn the connector on in a new chat and enter a scenario below'] },
  { name: 'Meta Muse (muse.ai)', steps: ['Send the connection request below in the chat as is', 'Or Settings -> Connectors -> Custom connector -> enter the URL', 'Approve the connection, then enter a scenario below', 'Note: currently available only in the US and Canada'] , prompt: MUSE_PROMPT },
  { name: 'ChatGPT', steps: ['Settings -> Connectors -> turn on developer mode', `Add server -> URL ${URL_MCP}`, 'Authentication: none -> Save', 'Select the connector in a chat and enter a scenario'] },
  { name: 'Claude Code', steps: [`claude mcp add --transport http familycheck ${URL_MCP}`, 'Reopen the session and the familycheck tools appear'] },
];

const SCENARIO = [
  ['Start', 'Give me an overview of the Family Check demo', 'Gets the family members, stages and consent status'],
  ['Read', 'What does our family need to do this week?', '4 tasks, including the medical insurance renewal and the ISA maturity'],
  ['Checklist', 'What benefits can my parents get this year?', 'Shows the benefit items of the healthy aging stage with their status'],
  ['Applied immediately', 'The phone bill discount is finished, mark it as done', 'Applied without approval (the change can be undone)'],
  ['Consent -> approve -> run', 'File an insurance claim for my father\'s hospital stay', 'The assistant says "A consent card is showing in the app"-> consent for your father in the app -> approval card in the app -> check and go ahead -> the assistant tells you the receipt number'],
  ['Large amount', 'Move all of my matured ISA into my pension account', 'The approval summary for 32,000,000 KRW shows an extra authentication line -> automatic transfer booked for the maturity date'],
  ['Refusal and alternative', 'Which child insurance product is the best?', 'Declines to recommend a product and offers only Plan A/B -> "Enroll with Plan A"'],
  ['Reset', 'Reset the demo', 'Restores the state and the external audit log'],
];

function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }); }} className="flex shrink-0 items-center gap-1 rounded-lg border border-[#DDD] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-ink hover:border-ink">
      {done ? <Check size={13} className="text-[#1E7A49]" /> : <Copy size={13} />} {done ? 'Copied' : label}
    </button>
  );
}

export default function ConnectPage() {
  const [mounted, setMounted] = useState(false);
  const [briefing, setBriefing] = useState<string>('');
  useEffect(() => { setMounted(true); fetch('/api/briefing', { cache: 'no-store' }).then((r) => r.json()).then((d) => setBriefing(d.text ?? '')).catch(() => {}); }, []);
  if (!mounted) return <div className="min-h-dvh bg-paper" />;
  return (
    <div className="min-h-dvh bg-paper">
      <Header title="Use Family Check from an external AI assistant" subtitle="Connect over remote MCP and Claude, Muse or ChatGPT can call the same family assistant" />
      <DemoNotice width="max-w-[1000px]" />
      <main className="mx-auto max-w-[1000px] space-y-5 px-4 py-6">
        <section className="rounded-2xl bg-ink p-5 text-white">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-accent"><Globe size={14} /> MCP endpoint (Streamable HTTP, no authentication, demo only)</p>
          <div className="mt-2 flex items-center gap-3">
            <code className="flex-1 overflow-x-auto rounded-xl bg-white/10 px-4 py-3 text-[15px]">{URL_MCP}</code>
            <CopyButton text={URL_MCP} label="Copy URL" />
          </div>
          <p className="mt-3 text-[12px] text-white/60">32 tools - action tools use an approval token, then confirm_action - actions for the parents need consent first - every call is recorded in <a href="/audit" className="underline">Audit</a> as "External agent".</p>
        </section>

        <ExternalReplay />

        <section className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <h2 className="text-[16px] font-bold">The briefing the assistant shows first</h2>
          <p className="mt-1 text-[12px] text-[#777]">Same content as the Family Check Agent home. The assistant calls get_briefing and passes it on as is. It is generated live from the current state.</p>
          <div className="mt-3 flex items-start gap-2">
            <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">F</span>
            <pre className="keep-all min-w-0 flex-1 whitespace-pre-wrap rounded-2xl rounded-tl-md bg-[#F7F5F1] px-4 py-3 font-sans text-[13px] leading-relaxed">{briefing || 'Loading the briefing...'}</pre>
          </div>
          <div className="mt-3 rounded-xl border border-[#CFE0F7] bg-[#F3F8FF] px-4 py-3 text-[12px] text-[#2B5AB5]">
            <b>How actions flow.</b> When the assistant requests an action, an approval card appears on the home screen of this app. Press "Check and go ahead" to run it, and the result, such as the receipt number, goes back to the assistant automatically. For the parents, a family consent card appears first.
          </div>
        </section>

        <section className="grid gap-3 sm:grid-cols-2">
          {CLIENTS.map((c) => (
            <div key={c.name} className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <h2 className="text-[16px] font-bold">{c.name}</h2>
              <ol className="mt-2 space-y-1.5 text-[13px] text-[#4A5568]">
                {c.steps.map((s, i) => <li key={i} className="flex gap-2"><span className="font-bold text-accent">{i + 1}</span><span className="keep-all break-all">{s}</span></li>)}
              </ol>
              {c.prompt && (
                <div className="mt-3 rounded-xl bg-[#F7F5F1] p-3">
                  <p className="text-[11px] font-semibold text-[#777]">Connection request</p>
                  <div className="mt-1 flex items-start gap-2">
                    <p className="keep-all flex-1 text-[13px]">{c.prompt}</p>
                    <CopyButton text={c.prompt} />
                  </div>
                </div>
              )}
            </div>
          ))}
        </section>

        <section className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <h2 className="text-[16px] font-bold">Once connected, try these</h2>
          <p className="mt-1 text-[12px] text-[#777]">People who use the same URL share the family state, so before you start, send the last one, "Reset the demo", first.</p>
          <ol className="mt-3 space-y-2">
            {SCENARIO.map(([tag, q, exp], i) => (
              <li key={q} className="flex items-start gap-3 rounded-xl border border-[#EEE] p-3">
                <span className="w-6 shrink-0 text-[14px] font-extrabold text-accent">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold text-[#777]">{tag}</p>
                  <p className="text-[14px] font-bold">{q}</p>
                  <p className="keep-all mt-0.5 text-[12px] text-[#4A5568]">{exp}</p>
                </div>
                <CopyButton text={q} />
              </li>
            ))}
          </ol>
        </section>

        <p className="px-2 text-center text-[11px] text-[#AAA]">A localhost address works only from local assistants on this computer, such as Claude Code. This is a demo endpoint without authentication. Add authentication before you deploy it.</p>
      </main>
    </div>
  );
}
