'use client';
import { useState } from 'react';
import { BookOpen, X } from 'lucide-react';
import { guide, guideGroups, type GuideGroup } from '@/lib/guide';
import { sendMessage } from '@/lib/client';
import { useAgentStore } from '@/store/useAgentStore';

export function GuideChips() {
  const [open, setOpen] = useState(false);
  const busy = useAgentStore((s) => s.busy);
  const featured = guide.filter((g) => g.featured);
  return (
    <div>
      <div className="flex items-center justify-between px-1">
        <p className="text-[12px] font-semibold text-[#777]">Try asking</p>
        <button onClick={() => setOpen(true)} className="flex items-center gap-1 text-[12px] font-semibold text-ink underline"><BookOpen size={13} /> All samples ({guide.length})</button>
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto pb-1">
        {featured.map((g) => (
          <button key={g.id} disabled={busy} onClick={() => sendMessage(g.question)} className="shrink-0 rounded-full border border-[#E2DFD8] bg-white px-3.5 py-2 text-[13px] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.04)] hover:border-ink disabled:opacity-50">
            {g.question}
          </button>
        ))}
      </div>
      {open && <GuideModal onClose={() => setOpen(false)} />}
    </div>
  );
}

export function GuideModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<GuideGroup>('Whole family');
  const busy = useAgentStore((s) => s.busy);
  const list = guide.filter((g) => g.group === tab);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0" onClick={onClose} />
      <div className="relative max-h-[88vh] w-full max-w-[720px] overflow-hidden rounded-t-[24px] bg-white sm:rounded-[24px]">
        <div className="flex items-center justify-between border-b border-[#EEE] px-5 py-4">
          <div>
            <h2 className="text-[18px] font-bold">Sample guide</h2>
            <p className="text-[12px] text-[#777]">These questions match data that really exists in Family Check, one to one. Press one to run it.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="p-1 text-[#999]"><X size={20} /></button>
        </div>
        <div className="no-scrollbar flex gap-4 overflow-x-auto border-b border-[#EEE] px-5">
          {guideGroups.map((g) => (
            <button key={g} onClick={() => setTab(g)} className={`shrink-0 whitespace-nowrap py-3 text-[13px] ${tab === g ? 'border-b-2 border-ink font-bold' : 'text-[#888]'}`}>{g} <span className="text-[#AAA]">{guide.filter((x) => x.group === g).length}</span></button>
          ))}
        </div>
        <div className="max-h-[60vh] space-y-2 overflow-y-auto p-4">
          {list.map((g) => (
            <button key={g.id} disabled={busy} onClick={() => { sendMessage(g.question); onClose(); }} className="block w-full rounded-2xl border border-[#EEE] p-4 text-left hover:border-ink disabled:opacity-50">
              <p className="text-[11px] font-semibold text-accent">{g.id}</p>
              <p className="mt-0.5 text-[15px] font-bold">{g.question}</p>
              <p className="mt-1 text-[12px] text-[#777]">What the agent does: {g.does}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
