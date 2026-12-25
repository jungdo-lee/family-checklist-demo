'use client';
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronRight, Sparkles } from 'lucide-react';
import { useAgentStore } from '@/store/useAgentStore';
import { familyEvents } from '@/lib/data/schedule';
import { ddayOf } from '@/lib/state';
import { sendMessage } from '@/lib/client';
import { birthPending, openTasks } from '@/lib/today';

export function Feed({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(!compact);
  useEffect(() => { setOpen(!compact); }, [compact]);
  const family = useAgentStore((s) => s.family);
  const busy = useAgentStore((s) => s.busy);
  const tasks = openTasks(family);
  const upcoming = [...familyEvents, ...family.events].map((e) => ({ ...e, dday: ddayOf(e.date) })).filter((e) => e.dday >= 0).sort((a, b) => a.dday - b.dday).slice(0, 3);
  if (compact && !open) {
    return (
      <button onClick={() => setOpen(true)} className="flex w-full items-center justify-between rounded-2xl bg-white px-4 py-3 text-left shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <span className="text-[13px] font-bold">To do this week <span className="text-accent">{tasks.length}</span>{upcoming[0] ? <span className="ml-2 font-normal text-[#777]">- {upcoming[0].date} {upcoming[0].title} (D-{upcoming[0].dday})</span> : null}</span>
        <ChevronRight size={16} className="text-[#AAA]" />
      </button>
    );
  }
  return (
    <section className="space-y-3">
      {compact && <button onClick={() => setOpen(false)} className="flex w-full items-center justify-between px-1 text-[12px] text-[#777]"><span>Hide tasks for this week</span><ChevronDown size={14} /></button>}
      {birthPending(family) && (
        <div className="rounded-2xl bg-[#FFF1E8] px-4 py-3">
          <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#B2521A]"><Sparkles size={13} /> Trigger - the agent tells you first</p>
          <p className="keep-all mt-1 text-[14px] font-bold">The birth registration of your first child is confirmed. Shall we go through the after-birth tasks in order?</p>
          <button disabled={busy} onClick={() => sendMessage('Our first child was just born. Show me the steps after a birth and start with what I can do now')} className="mt-2 rounded-xl bg-accent px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40">See after-birth tasks</button>
        </div>
      )}
      <div>
        <p className="px-1 text-[14px] font-bold">To do this week for Minjun's family <span className="text-[#999]">{tasks.length}</span></p>
        <div className="mt-2 space-y-2">
          {tasks.map((t, i) => (
            <div key={t.id} className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <span className="text-[14px] font-extrabold text-accent">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <p className="text-[12px] text-[#777]">{t.deadlineLabel} - {t.tag}</p>
                <p className="keep-all text-[13px] font-bold">{t.title}</p>
              </div>
              <button disabled={busy} onClick={() => sendMessage(t.prompt)} className="shrink-0 rounded-xl bg-accent px-3 py-2 text-[12px] font-bold text-white disabled:opacity-40">{t.cta}</button>
            </div>
          ))}
          {tasks.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-[13px] text-[#999]">All tasks for this week are done</p>}
        </div>
      </div>
      <div className="rounded-2xl bg-white px-4 py-3 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <p className="text-[13px] font-bold">Upcoming family events</p>
        <ul className="mt-1">
          {upcoming.map((e) => <li key={e.date + e.title} className="flex gap-3 py-1.5 text-[12px]"><span className="w-10 font-bold">{e.date}</span><span className="flex-1 text-[#333]">{e.title}</span><span className="text-[#999]">D-{e.dday}</span></li>)}
        </ul>
      </div>
    </section>
  );
}
