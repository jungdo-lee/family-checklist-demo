'use client';
import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { Header } from '@/components/Header';
import { DemoNotice } from '@/components/DemoNotice';
import { TraceRow } from '@/components/TracePanel';
import { useAgentStore, type AuditEntry } from '@/store/useAgentStore';
import { Globe, ThumbsDown, ThumbsUp } from 'lucide-react';
import type { Feedback } from '@/lib/mcp/store';

export default function AuditPage() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const local = useAgentStore((s) => s.audit);
  const [external, setExternal] = useState<(AuditEntry & { source?: string; client?: string })[]>([]);
  const [storage, setStorage] = useState('');
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  useEffect(() => { fetch('/api/feedback', { cache: 'no-store' }).then((r) => r.json()).then((d) => setFeedback(d.entries ?? [])).catch(() => {}); }, []);
  useEffect(() => {
    fetch('/api/audit').then((r) => r.json()).then((d) => { setExternal(d.entries ?? []); setStorage(d.storage ?? ''); }).catch(() => {});
  }, []);
  const audit = [...local.map((a) => ({ ...a, source: 'web' as string, client: undefined as string | undefined })), ...external].sort((a, b) => a.at.localeCompare(b.at));
  if (!mounted) return <div className="min-h-dvh bg-paper" />;
  const download = () => {
    const blob = new Blob([JSON.stringify(audit, null, 2)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'family-check-audit.json'; a.click();
  };
  const toolCalls = audit.reduce((n, a) => n + a.steps.filter((s) => s.phase === 'tool').length, 0);
  const approvals = audit.reduce((n, a) => n + a.steps.filter((s) => s.phase === 'approval' && s.status === 'ok').length, 0);
  const blocks = audit.reduce((n, a) => n + a.steps.filter((s) => s.status === 'block').length, 0);
  return (
    <div className="min-h-dvh bg-paper">
      <Header title="Audit - decisions and actions" subtitle="Every gateway decision, tool call and approval is recorded" />
      <DemoNotice width="max-w-[1000px]" />
      <main className="mx-auto max-w-[1000px] space-y-4 px-4 py-6">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[['Requests', audit.length], ['External agent', external.length], ['Tool calls', toolCalls], ['Approved actions', approvals], ['Blocked', blocks]].map(([k, v]) => (
            <div key={String(k)} className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]"><p className="text-[12px] text-[#777]">{k}</p><p className="text-[24px] font-extrabold">{v}</p></div>
          ))}
        </div>
        <div className="flex justify-end"><button onClick={download} className="flex items-center gap-1 rounded-full border border-[#DDD] bg-white px-3 py-1.5 text-[12px] font-semibold"><Download size={13} /> Export JSON</button></div>
        {storage && <p className="px-1 text-[11px] text-[#AAA]">External agent (MCP) call log storage: {storage} - MCP endpoint: /api/mcp</p>}
        <details className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <summary className="cursor-pointer text-[14px] font-bold">User feedback <span className="ml-2 text-[12px] font-normal text-[#777]">Good {feedback.filter((f) => f.rating === 'up').length} - Not good {feedback.filter((f) => f.rating === 'down').length} (all visitors, latest 500)</span></summary>
          {feedback.length === 0 && <p className="mt-3 text-[12px] text-[#999]">No feedback yet.</p>}
          <ul className="mt-3 space-y-2">
            {feedback.slice(0, 100).map((f) => (
              <li key={f.id} className="rounded-xl bg-[#F7F5F1] p-3 text-[12px]">
                <p className="flex items-center gap-1.5 text-[#777]">{f.rating === 'up' ? <ThumbsUp size={12} className="text-[#1E7A49]" /> : <ThumbsDown size={12} className="text-[#D03030]" />}{new Date(f.at).toLocaleString('en-US')}</p>
                {f.comment && <p className="keep-all mt-1 font-semibold text-ink">{f.comment}</p>}
                <p className="keep-all mt-1 text-[#555]">Q. {f.question || '(no question)'}</p>
                <p className="keep-all mt-0.5 line-clamp-2 text-[#888]">A. {f.answer}</p>
              </li>
            ))}
          </ul>
        </details>
        {audit.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-[13px] text-[#999]">No records yet. Ask something on the home screen.</p>}
        {[...audit].reverse().map((a) => (
          <details key={a.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]" open={a === audit[audit.length - 1]}>
            <summary className="cursor-pointer">
              <span className="text-[12px] text-[#777]">{new Date(a.at).toLocaleString('en-US')}</span>
              {a.source === 'external-agent' && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-[#DCE8FA] px-2 py-0.5 text-[11px] font-semibold text-[#2B5AB5]"><Globe size={11} /> Via external agent (MCP{a.client ? ` - ${a.client}` : ''})</span>}
              <span className="ml-2 text-[14px] font-bold">{a.request}</span>
              <span className="ml-2 text-[12px] text-[#999]">{a.steps.length} steps</span>
            </summary>
            <div className="mt-3 space-y-1.5">{a.steps.map((s) => <TraceRow key={s.id} s={s} dark={false} />)}</div>
          </details>
        ))}
      </main>
    </div>
  );
}
