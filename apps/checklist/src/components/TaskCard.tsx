import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { WeeklyTask } from '../data/schedule';

export function TaskCard({ task }: { task: WeeklyTask }) {
  const to = `/member/${task.memberId}?item=${task.itemId}`;
  if (task.featured) {
    return (
      <div className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="flex items-center gap-2 text-[12px] text-[#777]">
          {task.dday && <span className="rounded bg-[#FDE4E4] px-1.5 py-0.5 font-bold text-[#D03030]">{task.dday}</span>}
          <span>{task.tag}</span>
        </div>
        <p className="keep-all mt-2 whitespace-pre-line text-[17px] font-bold leading-snug">{task.title}</p>
        <Link to={to} className="mt-4 block rounded-xl bg-ink py-3.5 text-center text-[14px] font-semibold text-white">
          {task.cta ?? 'See details'}
        </Link>
      </div>
    );
  }
  return (
    <Link to={to} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#FCEBDD] text-center text-[10px] leading-tight font-semibold text-[#B2521A]">
        {task.tag}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-bold">{task.title}</p>
        {task.description && <p className="mt-0.5 text-[12px] text-[#777]">{task.description}</p>}
      </div>
      <ChevronRight size={18} className="text-[#AAA]" />
    </Link>
  );
}
