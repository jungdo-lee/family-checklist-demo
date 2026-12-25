import { Check } from 'lucide-react';
import type { Member } from '../data/types';
import { STAGES } from '../data/types';
import { PARENT_HEALTH, STAGE_DESC } from '../data/stages';
import { useChecklistStore } from '../store/useChecklistStore';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

export function StageSheet({ member, onClose, onChanged }: { member: Member; onClose: () => void; onChanged: (stage: number) => void }) {
  const setStage = useChecklistStore((s) => s.setStage);
  const toast = useToast();
  const stages = STAGES[member.profile];
  const pick = (i: number) => {
    setStage(member.id, i);
    onChanged(i);
    toast(`${stages[i]} is now the current stage`);
    onClose();
  };
  return (
    <Sheet title="Update life stage" onClose={onClose}>
      {member.profile === 'parent' && (
        <>
          <p className="mt-1 text-[13px] text-[#666]">How is your parents' health these days?</p>
          <div className="mt-3 space-y-2">
            {PARENT_HEALTH.map((h) => (
              <button key={h.label} onClick={() => pick(h.stage)} className="flex w-full items-center justify-between rounded-xl bg-[#F0EEEA] px-4 py-3 text-left text-[14px] font-medium">
                {h.label}
                <span className="text-[12px] text-[#777]">{stages[h.stage]}</span>
              </button>
            ))}
          </div>
          <p className="mt-5 text-[12px] font-semibold text-[#777]">Choose directly</p>
        </>
      )}
      <ul className="mt-3 space-y-2">
        {stages.map((s, i) => {
          const cur = i === member.currentStage;
          return (
            <li key={s}>
              <button onClick={() => pick(i)} className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left ${cur ? 'border-ink' : 'border-[#E5E5E5]'}`}>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${cur ? 'bg-ink text-white' : 'bg-[#F0EEEA] text-[#777]'}`}>
                  {cur ? <Check size={13} /> : i + 1}
                </span>
                <span>
                  <span className="block text-[14px] font-bold">{s}</span>
                  <span className="block text-[12px] text-[#777]">{STAGE_DESC[member.profile][i]}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
