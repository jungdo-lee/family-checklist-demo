import { ChevronRight, Lightbulb } from 'lucide-react';
import type { Insight } from '../data/insights';
import { CategoryBadge } from './Badges';

export function InsightCard({ insight, onOpen }: { insight: Insight; onOpen: (itemId: string) => void }) {
  return (
    <div className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#333] px-3 py-1.5 text-[12px] font-semibold text-white">
        <Lightbulb size={13} className="text-[#FFD35C]" />
        {insight.pill}
      </span>
      <p className="keep-all mt-3 whitespace-pre-line text-[19px] font-bold leading-snug">{insight.title}</p>
      <p className="keep-all mt-2 text-[13px] leading-relaxed text-[#666]">{insight.body}</p>
      {insight.cta && (
        <button
          onClick={() => onOpen(insight.cta!.itemId)}
          className="mt-4 flex w-full items-center gap-2 rounded-xl border border-[#E5E5E5] px-4 py-3.5 text-left"
        >
          <CategoryBadge category={insight.cta.category} />
          <span className="flex-1 text-[14px] font-semibold">{insight.cta.label}</span>
          <ChevronRight size={16} className="text-[#AAA]" />
        </button>
      )}
      {insight.actions && (
        <div className="mt-4 space-y-2">
          {insight.actions.map((a, i) => (
            <button
              key={a.itemId}
              onClick={() => onOpen(a.itemId)}
              className="flex w-full items-center gap-3 rounded-xl border border-[#E5E5E5] px-4 py-3.5 text-left"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#DCF3E3] text-[12px] font-bold text-[#1E7A49]">{i + 1}</span>
              <span className="flex-1 text-[14px] font-semibold">{a.label}</span>
              <ChevronRight size={16} className="text-[#AAA]" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
