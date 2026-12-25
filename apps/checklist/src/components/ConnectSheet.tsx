import { Check, Loader2 } from 'lucide-react';
import { useState } from 'react';
import type { Member, Status } from '../data/types';
import type { ItemWithState } from '../lib/checklist';
import { useChecklistStore } from '../store/useChecklistStore';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

const SOURCES: Record<Member['profile'], string[]> = {
  parent: ['National Pension Service', 'National Health Insurance Service', 'Insurers (Find My Insurance)', 'Bank accounts (MyData)', 'National Tax Service Hometax'],
  couple: ['National Tax Service Hometax', 'National Pension Service', 'Retirement pension provider', 'Banks and brokers (MyData)', 'Insurers (Find My Insurance)'],
  child: ['Bokjiro (parental benefit, child allowance)', 'Banks and brokers (child accounts)', 'Insurers (Find My Insurance)', 'National Tax Service Hometax (gift tax)'],
};

export function ConnectSheet({ member, items, onClose }: { member: Member; items: ItemWithState[]; onClose: () => void }) {
  const sources = SOURCES[member.profile];
  const [picked, setPicked] = useState<boolean[]>(sources.map(() => true));
  const [phase, setPhase] = useState<'pick' | 'loading' | 'done'>('pick');
  const [step, setStep] = useState(0);
  const [result, setResult] = useState({ total: 0, progress: 0, check: 0 });
  const setStatuses = useChecklistStore((s) => s.setStatuses);
  const setConnected = useChecklistStore((s) => s.setConnected);
  const toast = useToast();
  const todo = items.filter((i) => i.status === 'todo');
  const n = picked.filter(Boolean).length;

  const run = () => {
    setPhase('loading');
    const chosen = sources.filter((_, i) => picked[i]);
    chosen.forEach((_, i) => window.setTimeout(() => setStep(i + 1), 350 * (i + 1)));
    window.setTimeout(() => {
      const entries: [string, Status][] = todo.map((it, i) => [it.id, i % 3 === 1 ? 'needs_check' : 'in_progress']);
      setStatuses(member.stateKey, entries);
      setConnected(member.stateKey);
      const check = entries.filter(([, st]) => st === 'needs_check').length;
      setResult({ total: entries.length, progress: entries.length - check, check });
      setPhase('done');
    }, 350 * chosen.length + 500);
  };

  return (
    <Sheet title={member.connectLabel} onClose={onClose}>
      {phase === 'pick' && (
        <>
          <p className="mt-1 text-[13px] text-[#666]">Unchecked items to check with the connected institutions: {todo.length}.</p>
          <ul className="mt-4 space-y-2">
            {sources.map((s, i) => (
              <li key={s}>
                <button
                  onClick={() => setPicked((p) => p.map((v, j) => (j === i ? !v : v)))}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#E5E5E5] px-4 py-3.5 text-left"
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded-md ${picked[i] ? 'bg-ink text-white' : 'border border-[#CCC]'}`}>
                    {picked[i] && <Check size={13} />}
                  </span>
                  <span className="text-[14px] font-medium">{s}</span>
                </button>
              </li>
            ))}
          </ul>
          <button
            disabled={n === 0}
            onClick={run}
            className="mt-5 w-full rounded-xl bg-ink py-3.5 text-[14px] font-semibold text-white disabled:opacity-40"
          >
            {n} selected - connect and check
          </button>
          <p className="mt-3 text-center text-[11px] text-[#AAA]">This is a demo: the results are simulated and no institution is contacted.</p>
        </>
      )}
      {phase === 'loading' && (
        <div className="py-8 text-center">
          <Loader2 size={28} className="mx-auto animate-spin text-ink" />
          <p className="mt-4 text-[15px] font-bold">Getting your information</p>
          <ul className="mt-4 space-y-1.5 text-[13px] text-[#666]">
            {sources.filter((_, i) => picked[i]).map((s, i) => (
              <li key={s} className={i < step ? 'text-ink' : ''}>
                {i < step ? '✓ ' : '- '}{s}
              </li>
            ))}
          </ul>
        </div>
      )}
      {phase === 'done' && (
        <div className="py-6 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#DCF3E3] text-[#1E7A49]">
            <Check size={24} />
          </span>
          <p className="mt-4 text-[17px] font-bold">{result.total} items checked</p>
          <p className="mt-1 text-[13px] text-[#666]">
            {result.total > 0 ? `In progress ${result.progress}, needs review ${result.check}` : 'There were no unchecked items, so nothing changed'}
          </p>
          <button onClick={() => { toast('Checklist updated'); onClose(); }} className="mt-6 w-full rounded-xl bg-ink py-3.5 text-[14px] font-semibold text-white">
            See the checklist
          </button>
        </div>
      )}
    </Sheet>
  );
}
