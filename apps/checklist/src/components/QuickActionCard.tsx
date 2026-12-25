import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { QuickAction } from '../data/schedule';

export function QuickActionCard({ action }: { action: QuickAction }) {
  const to = `/member/${action.memberId}?item=${action.itemId}`;
  if (action.kind === 'plain') {
    return (
      <Link to={to} className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <div className="min-w-0 flex-1">
          <p className="text-[12px] text-[#777]">{action.label}</p>
          <p className="mt-0.5 text-[16px] font-bold">{action.title}</p>
          <p className="mt-0.5 text-[12px] text-[#777]">{action.description}</p>
        </div>
        <ChevronRight size={18} className="text-[#AAA]" />
      </Link>
    );
  }
  return (
    <Link to={to} className="block rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-accent">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
        {action.label}
      </p>
      <p className="keep-all mt-1.5 whitespace-pre-line text-[16px] font-bold leading-snug">{action.title}</p>
      <p className="mt-1 text-[12px] text-[#777]">{action.description}</p>
      <div className="mt-3 flex items-center justify-between border-t border-[#EEE] pt-3 text-[13px]">
        <span className="font-semibold">{action.rxLabel}</span>
        {action.points !== undefined && <span className="text-[#777]">+{action.points} pts</span>}
      </div>
    </Link>
  );
}
