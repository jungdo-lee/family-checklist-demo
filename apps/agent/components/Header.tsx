'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Globe, RotateCcw, ScrollText } from 'lucide-react';
import { useAgentStore } from '@/store/useAgentStore';
import { checklistLink } from '@/lib/sync';

export function Header({ title, subtitle, taskCount }: { title?: string; subtitle?: string; taskCount?: number }) {
  const { view, setView, resetAll, busy } = useAgentStore();
  const [asking, setAsking] = useState(false);
  // State right before a reset. Undo can restore it for a few seconds
  const [undo, setUndo] = useState<Partial<ReturnType<typeof useAgentStore.getState>> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const doReset = () => {
    const { family, history, transcript, trace, audit, snoozed, chip } = useAgentStore.getState();
    resetAll();
    setAsking(false);
    window.scrollTo({ top: 0 });
    setUndo({ family, history, transcript, trace, audit, snoozed, chip });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setUndo(null), 6000);
  };
  const doUndo = () => { if (undo) useAgentStore.setState(undo); setUndo(null); if (timer.current) clearTimeout(timer.current); };
  const customer = view === 'customer';
  const width = customer ? 'max-w-[680px]' : 'max-w-[1200px]';
  return (
    <header className="bg-ink text-white">
      <div className={`mx-auto flex items-center justify-between px-5 py-4 ${width}`}>
        <div className="flex items-center gap-3">
          <Link href="/" className="whitespace-nowrap text-[20px] font-extrabold tracking-tight">Family Check <span className="text-accent">AGENT</span></Link>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-[12px] sm:gap-2">
          <button onClick={() => setView(customer ? 'operator' : 'customer')} title={customer ? 'Switch to operator view' : 'Switch to customer view'} className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1.5 hover:bg-white/20 sm:px-3">
            {customer ? <EyeOff size={14} /> : <Eye size={14} />}
            <span className="hidden sm:inline">{customer ? 'Customer view' : 'Operator view'}</span>
          </button>
          <Link href="/connect" title="Connect assistant" className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1.5 hover:bg-white/20 sm:px-3"><Globe size={14} /><span className="hidden sm:inline">Connect</span></Link>
          {!customer && <Link href="/audit" title="Audit" className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1.5 hover:bg-white/20 sm:px-3"><ScrollText size={14} /><span className="hidden sm:inline">Audit</span></Link>}
          <a href={checklistLink()} target="_blank" rel="noreferrer" title="Open the Family Check app with the same family data" className="hidden whitespace-nowrap rounded-full bg-white/10 px-3 py-1.5 hover:bg-white/20 md:inline">Checklist</a>
          <button disabled={busy} onClick={() => setAsking(true)} title="Restore the chat and the demo state" className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-white/10 px-2.5 py-1.5 hover:bg-white/20 disabled:opacity-40 sm:px-3"><RotateCcw size={14} /><span>Reset</span></button>
        </div>
      </div>
      <div className={`mx-auto px-5 pb-5 ${width}`}>
        <p className="text-[12px] text-white/60">{subtitle ?? `Minjun's family of 5${taskCount !== undefined ? ` - tasks this week: ${taskCount}` : ''}`}</p>
        <h1 className="keep-all mt-1 text-[22px] font-bold leading-snug">{title ?? 'How can I help, Minjun?'}</h1>
      </div>
      {asking && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 text-ink sm:items-center" role="dialog" aria-modal="true" aria-labelledby="reset-title" onKeyDown={(e) => { if (e.key === 'Escape') setAsking(false); }}>
          <div className="absolute inset-0" onClick={() => setAsking(false)} />
          <div className="relative w-full max-w-[400px] rounded-t-[24px] bg-white p-5 pb-[max(20px,env(safe-area-inset-bottom))] sm:rounded-[24px]">
            <p id="reset-title" className="text-[17px] font-bold">Start the chat over?</p>
            <p className="keep-all mt-1.5 text-[13px] text-[#666]">The chat, and the checklist and transactions changed in the demo, all go back to the start. You can undo this for a few seconds after the reset.</p>
            <div className="mt-4 flex gap-2">
              <button autoFocus onClick={() => setAsking(false)} className="flex-1 rounded-xl border border-[#DDD] py-3 text-[14px] font-semibold">Cancel</button>
              <button onClick={doReset} className="flex-1 rounded-xl bg-ink py-3 text-[14px] font-semibold text-white">Reset</button>
            </div>
          </div>
        </div>
      )}
      {undo && (
        <div className="fixed inset-x-0 top-4 z-50 flex justify-center px-4" role="status">
          <div className="flex items-center gap-3 rounded-full bg-navy px-4 py-2.5 text-[13px] text-white shadow-lg">
            <span>The chat was reset</span>
            <button onClick={doUndo} className="font-bold text-accent">Undo</button>
          </div>
        </div>
      )}
    </header>
  );
}
