'use client';
import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { TraceStep } from '@/lib/agent/events';

const PHASE: Record<TraceStep['phase'], { label: string; color: string }> = {
  identity: { label: 'Identity', color: 'bg-[#7C8CF8]' },
  intent: { label: 'Intent', color: 'bg-[#4FB3BF]' },
  consent: { label: 'Consent', color: 'bg-[#E9A23B]' },
  policy: { label: 'Policy', color: 'bg-[#F26B1D]' },
  tool: { label: 'Tool', color: 'bg-[#5CB85C]' },
  approval: { label: 'Approval', color: 'bg-[#C97BDB]' },
  response: { label: 'Response', color: 'bg-[#9AA0AE]' },
};
const STATUS: Record<TraceStep['status'], string> = { ok: 'text-[#9FE1B3]', warn: 'text-[#FFD36A]', block: 'text-[#FF8A8A]', pending: 'text-[#8EC5FF]' };

export function TraceRow({ s, dark = true }: { s: TraceStep; dark?: boolean }) {
  const [open, setOpen] = useState(false);
  const has = s.input !== undefined || s.output !== undefined;
  const p = PHASE[s.phase];
  return (
    <div className={`rounded-xl px-3 py-2.5 ${dark ? 'bg-white/5' : 'bg-[#F5F3EF]'}`}>
      <button onClick={() => has && setOpen((v) => !v)} className="flex w-full items-start gap-2 text-left">
        <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${p.color}`} />
        <div className="min-w-0 flex-1">
          <p className={`text-[11px] font-semibold ${dark ? 'text-white/50' : 'text-[#777]'}`}>{p.label}{s.source ? ` - ${s.source}` : ''}{s.ms !== undefined ? ` - ${s.ms}ms` : ''}</p>
          <p className={`keep-all text-[13px] font-semibold ${dark ? STATUS[s.status] : 'text-ink'}`}>{s.title}</p>
          {s.detail && <p className={`keep-all mt-0.5 text-[12px] ${dark ? 'text-white/60' : 'text-[#666]'}`}>{s.detail}</p>}
        </div>
        {has && (open ? <ChevronDown size={14} className="mt-1 shrink-0 opacity-60" /> : <ChevronRight size={14} className="mt-1 shrink-0 opacity-60" />)}
      </button>
      {open && (
        <div className={`mt-2 space-y-1 rounded-lg p-2 text-[11px] ${dark ? 'bg-black/30 text-white/80' : 'bg-white text-[#333]'}`}>
          {s.input !== undefined && <pre className="whitespace-pre-wrap break-all"><b>in</b> {JSON.stringify(s.input)}</pre>}
          {s.output !== undefined && <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all"><b>out</b> {JSON.stringify(s.output, null, 1)}</pre>}
        </div>
      )}
    </div>
  );
}

export function TracePanel({ steps, compact = false }: { steps: TraceStep[]; compact?: boolean }) {
  return (
    <div className={`${compact ? '' : 'rounded-2xl'} bg-navy p-4 text-white`}>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-bold">Agent Gateway Trace</p>
        <p className="text-[11px] text-white/50">Identity -&gt; Intent -&gt; Consent -&gt; Policy -&gt; Tool -&gt; Approval</p>
      </div>
      <div className="mt-3 space-y-1.5">
        {steps.length === 0 && <p className="rounded-xl bg-white/5 p-3 text-[12px] text-white/50">Send a request and the gateway decisions appear here.</p>}
        {steps.slice(-60).map((s) => <TraceRow key={s.id} s={s} />)}
      </div>
    </div>
  );
}
