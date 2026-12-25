import type { Category, Status } from '../data/types';
import { STATUS_LABEL } from '../data/types';

export const CATEGORY_STYLE: Record<Category, string> = {
  'Benefits': 'bg-[#FBF1CF] text-[#8A6414]',
  'Tax': 'bg-[#DCF3E3] text-[#1E7A49]',
  'Retirement': 'bg-[#DEE8FA] text-[#2B5AB5]',
  'Assets': 'bg-[#DCEEF9] text-[#1F6B9E]',
  'Estate': 'bg-[#ECECEC] text-[#555555]',
  'Insurance': 'bg-[#EBE2F7] text-[#6A3FA3]',
  'Living and safety': 'bg-[#FBE6D6] text-[#B2521A]',
};

const STATUS_STYLE: Record<Status, string> = {
  todo: 'bg-white border border-[#DDDDDD] text-[#777777]',
  in_progress: 'bg-[#E3F4E8] text-[#1E7A49]',
  needs_check: 'bg-[#FDE4E4] text-[#D03030]',
  planned: 'bg-[#EEEEEE] text-[#666666]',
  done: 'bg-[#EEEEEE] text-[#888888]',
};

export function CategoryBadge({ category, className = '' }: { category: Category; className?: string }) {
  return (
    <span className={`inline-block rounded-md px-2 py-0.5 text-[11px] font-semibold ${CATEGORY_STYLE[category]} ${className}`}>
      {category}
    </span>
  );
}

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={`inline-block rounded px-1.5 py-[1px] text-[10px] font-medium leading-4 ${STATUS_STYLE[status]}`}>
      {STATUS_LABEL[status]}
    </span>
  );
}
