import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { allItems } from '../data/checklist';
import { STAGES } from '../data/types';
import { resolveState } from '../lib/checklist';
import { useChecklistStore } from '../store/useChecklistStore';
import { useMembers } from '../lib/members';

export function AllChecklist() {
  const states = useChecklistStore((s) => s.states);
  const members = useMembers();
  return (
    <>
      <AppHeader active="family">
        <h1 className="mt-5 text-[22px] font-bold">All checklists</h1>
        <p className="mt-1 text-[12px] text-white/60">Life-stage progress of each family member</p>
      </AppHeader>
      <main className="space-y-3 px-4 pb-12 pt-5">
        {members.map((m) => {
          const stages = STAGES[m.profile];
          return (
            <div key={m.id} className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
              <Link to={`/member/${m.id}`} className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F3D7C3] text-[20px]">{m.avatar}</span>
                <div className="flex-1">
                  <p className="text-[15px] font-bold">{m.name}</p>
                  <p className="text-[12px] text-[#777]">{m.chip} - now {stages[m.currentStage]}</p>
                </div>
                <ChevronRight size={18} className="text-[#AAA]" />
              </Link>
              <ul className="mt-3 space-y-1.5">
                {stages.map((s, i) => {
                  const list = allItems.filter((it) => it.profile === m.profile && it.stageIndex === i);
                  const done = list.filter((it) => resolveState(states, m.stateKey, it.id).status === 'done').length;
                  const pct = list.length ? Math.round((done / list.length) * 100) : 0;
                  return (
                    <li key={s}>
                      <Link to={`/member/${m.id}?stage=${i}`} className="flex items-center gap-3 text-[12px]">
                        <span className={`w-20 shrink-0 ${i === m.currentStage ? 'font-bold text-ink' : 'text-[#777]'}`}>{s}</span>
                        <span className="h-1.5 flex-1 rounded-full bg-[#EEE]">
                          <span className="block h-1.5 rounded-full bg-ink" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="w-12 shrink-0 text-right text-[#777]">{done}/{list.length}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </main>
    </>
  );
}
