'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Globe, ShieldCheck, UserCheck, X } from 'lucide-react';
import { MEMBER_LABEL } from '@/lib/gateway/identity';
import { useAgentStore } from '@/store/useAgentStore';

interface Summary { title: string; lines: { label: string; before?: string; after: string }[]; reversible: boolean; onBehalfOf: string; source: string }
interface Pending { token: string; kind: 'consent' | 'approval'; tool: string; memberId?: string; summary: Summary; createdAt: string; client?: string }

function receiptOf(result: unknown): string | null {
  if (!result || typeof result !== 'object') return null;
  const r = result as Record<string, unknown>;
  for (const [k, label] of [['claimNo', 'Receipt no.'], ['txId', 'Transaction no.'], ['policyNo', 'Policy no.'], ['requestNo', 'Receipt no.']] as const) {
    if (typeof r[k] === 'string') return `${label} ${String(r[k])}`;
  }
  return null;
}

// Consent and approval cards for actions requested by an external AI assistant (MCP). Shows the principle that approval happens in the app before anything runs.
export function ExternalApprovals({ highlight }: { highlight?: string | null }) {
  const [items, setItems] = useState<Pending[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, { status: string; result?: unknown }>>({});
  const setFamily = useAgentStore((s) => s.setFamily);

  // Returns the number of pending approvals, or -1 while the page is hidden
  const refresh = useCallback(async () => {
    if (document.visibilityState !== 'visible') return -1;
    try {
      const r = await fetch('/api/pending', { cache: 'no-store' });
      const d = await r.json();
      setItems(d.pending ?? []);
      return (d.pending ?? []).length as number;
    } catch { return 0; }
  }, []);

  // Adaptive polling: every 3 seconds while external requests are pending, otherwise from 5 seconds doubling up to 60.
  // Stops while the page is hidden and checks at once when it is visible or focused again. (Fewer Blob reads)
  const delay = useRef(highlight ? 3000 : 5000);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      const n = await refresh();
      if (stopped || n < 0) return;
      delay.current = n > 0 ? 3000 : Math.min(delay.current * 2, 60000);
      timer = setTimeout(tick, delay.current);
    };
    const wake = () => {
      if (document.visibilityState !== 'visible') return;
      clearTimeout(timer);
      delay.current = 5000;
      tick();
    };
    tick();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('focus', wake);
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); window.removeEventListener('focus', wake); };
  }, [refresh]);

  const decide = async (p: Pending, decision: 'approve' | 'reject') => {
    setBusy(p.token);
    try {
      const r = await fetch('/api/pending', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: p.token, decision }) });
      const d = await r.json();
      setDone((m) => ({ ...m, [p.token]: { status: d.status, result: d.result } }));
      // The shared state may have changed, so sync the web demo state with the server
      try { const s = await fetch('/api/state', { cache: 'no-store' }); if (s.ok) setFamily(await s.json()); } catch { /* ignore */ }
      setTimeout(refresh, 500);
    } finally { setBusy(null); }
  };

  const resolved = Object.entries(done).slice(-3);
  if (items.length === 0 && resolved.length === 0) return null;
  return (
    <section className="space-y-2">
      {items.map((p) => {
        const isConsent = p.kind === 'consent';
        const who = MEMBER_LABEL[p.memberId ?? '']?.split(' (')[0] ?? 'Family';
        return (
          <div key={p.token} className={`rounded-2xl border p-4 shadow-[0_2px_12px_rgba(0,0,0,0.06)] ${highlight === p.token ? 'ring-2 ring-accent' : ''} ${isConsent ? 'border-[#F3C9A8] bg-[#FFF6EF]' : 'border-[#CFE0F7] bg-[#F3F8FF]'}`}>
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#2B5AB5]"><Globe size={13} /> External AI assistant{p.client && p.client !== 'external-agent' ? ` (${p.client})` : ''} sent a request - {new Date(p.createdAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</p>
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-[#555]">
              {isConsent ? <UserCheck size={14} className="text-accent" /> : <ShieldCheck size={14} className="text-[#2B5AB5]" />}
              {isConsent ? `${who}: consent needed` : 'Please check before going ahead'} - {p.summary?.source}
            </p>
            <p className="mt-1 text-[16px] font-bold">{p.summary?.title ?? p.tool}</p>
            <dl className="mt-2 space-y-1 text-[13px]">
              {(p.summary?.lines ?? []).map((l) => (
                <div key={l.label} className="flex gap-2"><dt className="w-20 shrink-0 text-[#777]">{l.label}</dt><dd className="flex-1">{l.before ? <><span className="text-[#999] line-through">{l.before}</span> <span className="mx-1 text-[#AAA]">-&gt;</span></> : null}{l.after}</dd></div>
              ))}
              <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#777]">In the name of</dt><dd>{MEMBER_LABEL[p.summary?.onBehalfOf ?? ''] ?? p.summary?.onBehalfOf}</dd></div>
            </dl>
            <div className="mt-3 flex gap-2">
              <button disabled={busy === p.token} onClick={() => decide(p, 'approve')} className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-ink py-3 text-[14px] font-semibold text-white disabled:opacity-40"><Check size={15} /> {isConsent ? `${who} - consent on their behalf` : 'Check and go ahead'}</button>
              <button disabled={busy === p.token} onClick={() => decide(p, 'reject')} className="flex items-center justify-center gap-1 rounded-xl border border-[#DDD] bg-white px-4 py-3 text-[14px] font-semibold disabled:opacity-40"><X size={15} /> Not now</button>
            </div>
            <p className="mt-2 text-[11px] text-[#999]">The result goes to the AI assistant that asked, automatically.</p>
          </div>
        );
      })}
      {resolved.map(([token, r]) => (
        <div key={token} className="rounded-2xl bg-white px-4 py-3 text-[13px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <p className={`font-semibold ${r.status === 'approved' ? 'text-[#1E7A49]' : 'text-[#D03030]'}`}>{r.status === 'approved' ? 'Approved. The result was sent to the AI assistant.' : 'Not executed. The AI assistant was told.'}</p>
          {receiptOf(r.result) && <p className="mt-0.5 text-[#555]">{receiptOf(r.result)}</p>}
        </div>
      ))}
    </section>
  );
}
