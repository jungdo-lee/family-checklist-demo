'use client';
import { useEffect, useState } from 'react';
import { Activity, X } from 'lucide-react';
import { Header } from '@/components/Header';
import { DemoNotice } from '@/components/DemoNotice';
import { ChatThread, Composer } from '@/components/Chat';
import { Feed } from '@/components/Feed';
import { TracePanel } from '@/components/TracePanel';
import { ExternalApprovals } from '@/components/ExternalApprovals';
import { useAgentStore } from '@/store/useAgentStore';
import { weeklyTasks } from '@/lib/data/schedule';
import { memberById } from '@/lib/data/members';
import { resolveStatus } from '@/lib/state';
import { startFamilySync } from '@/lib/sync';
import { useProgressFollowUp } from '@/lib/progress';

export default function Home() {
  const [mounted, setMounted] = useState(false);
  const [traceOpen, setTraceOpen] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);
  useEffect(() => { try { setHighlight(new URLSearchParams(window.location.search).get('approve')); } catch { /* ignore */ } }, []);
  useEffect(() => setMounted(true), []);
  useEffect(() => startFamilySync(), []);
  useProgressFollowUp();
  const view = useAgentStore((s) => s.view);
  const trace = useAgentStore((s) => s.trace);
  const busy = useAgentStore((s) => s.busy);
  const family = useAgentStore((s) => s.family);
  if (!mounted) return <div className="min-h-dvh bg-paper" />;
  const taskCount = weeklyTasks.filter((t) => resolveStatus(family, memberById(t.memberId)!.stateKey, t.itemId) !== 'done').length;

  if (view === 'customer') {
    return (
      <div className="min-h-dvh bg-paper">
        <Header taskCount={taskCount} />
        <DemoNotice width="max-w-[680px]" />
        <main className="mx-auto max-w-[680px] space-y-4 px-4 pb-52 pt-5">
          <ExternalApprovals highlight={highlight} />
          <ChatThread />
        </main>
        <div className="fixed inset-x-0 bottom-0 z-20 bg-paper px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-2">
          {/* Gradient only at the top, so the chat fades out naturally under the input area */}
          <div className="pointer-events-none absolute inset-x-0 -top-6 h-6 bg-gradient-to-t from-paper to-transparent" />
          <div className="mx-auto max-w-[680px]">
            <Composer autoFocus />
            <p className="mt-1.5 text-center text-[10px] text-[#AAA]">Demo with mock data. General information only, not tax, legal or insurance advice</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh bg-paper">
      <Header />
      <DemoNotice width="max-w-[1200px]" />
      <main className="mx-auto grid max-w-[1200px] gap-6 px-4 py-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-5">
          <ExternalApprovals highlight={highlight} />
          <ChatThread />
          <Composer />
          <p className="px-2 text-center text-[11px] text-[#AAA]">This is a demo with mock data. The content is general information, not tax, legal or insurance advice.</p>
        </div>
        <aside className="space-y-5">
          <Feed />
          <div className="hidden lg:block"><TracePanel steps={trace} /></div>
        </aside>
      </main>
      <button onClick={() => setTraceOpen(true)} className="fixed bottom-4 right-4 z-30 flex items-center gap-2 rounded-full bg-navy px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg lg:hidden">
        <Activity size={15} className={busy ? 'animate-pulse text-[#9FE1B3]' : ''} /> Watch the agent work <span className="rounded-full bg-white/20 px-1.5 text-[11px]">{trace.length}</span>
      </button>
      {traceOpen && (
        <div className="fixed inset-0 z-40 flex items-end lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setTraceOpen(false)} />
          <div className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-[24px] bg-navy">
            <button onClick={() => setTraceOpen(false)} aria-label="Close" className="absolute right-4 top-4 z-10 text-white/70"><X size={20} /></button>
            <TracePanel steps={trace} compact />
          </div>
        </div>
      )}
    </div>
  );
}
