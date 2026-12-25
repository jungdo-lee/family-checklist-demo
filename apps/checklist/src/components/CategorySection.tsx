import { Check, ChevronRight } from 'lucide-react';
import type { Category } from '../data/types';
import type { ItemWithState } from '../lib/checklist';
import { CATEGORY_STYLE, CategoryBadge, StatusBadge } from './Badges';

export function CategorySection({
  category,
  items,
  onOpen,
}: {
  category: Category;
  items: ItemWithState[];
  onOpen: (id: string) => void;
}) {
  const done = items.filter((i) => i.status === 'done').length;
  let n = 0;
  return (
    <section className="rounded-2xl bg-[#ECEAE5] p-3">
      <div className="flex items-center justify-between px-1 pb-2 pt-1">
        <CategoryBadge category={category} />
        <span className="text-[12px] text-[#777]">
          <b className="text-ink">{done}</b> / {items.length} done
        </span>
      </div>
      <div className="space-y-2">
        {items.map((item) => {
          const isDone = item.status === 'done';
          if (!isDone) n += 1;
          return (
            <button
              key={item.id}
              onClick={() => onOpen(item.id)}
              className={`flex w-full items-center gap-3 rounded-xl p-4 text-left ${isDone ? 'bg-[#F3F2EF]' : 'bg-white'}`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[13px] font-bold ${
                  isDone ? 'bg-[#E4E2DE] text-[#999]' : CATEGORY_STYLE[category]
                }`}
              >
                {isDone ? <Check size={15} /> : n}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`keep-all text-[14px] font-bold leading-snug ${isDone ? 'text-[#999] line-through decoration-[#CCC]' : ''}`}>
                  {item.title}
                  {!isDone && (
                    <span className="ml-1.5 inline-block align-middle">
                      <StatusBadge status={item.status} />
                    </span>
                  )}
                </p>
                <p className={`keep-all mt-0.5 text-[12px] leading-snug ${isDone ? 'text-[#AAA]' : 'text-[#777]'}`}>{item.description}</p>
              </div>
              <ChevronRight size={16} className="shrink-0 text-[#BBB]" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
