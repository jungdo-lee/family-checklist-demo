import { ChevronRight } from 'lucide-react';
import type { Assets } from '../store/useChecklistStore';
import { fmtMan } from '../lib/members';

const LIMIT = 2000;

export function ChildAssetCard({ name, assets, onOpenAssets }: { name: string; assets: Assets; onOpenAssets: () => void }) {
  const total = assets.bank + assets.stock;
  const pct = Math.min(100, Math.round((assets.gift / LIMIT) * 100));
  return (
    <div className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
      <button onClick={onOpenAssets} className="flex w-full items-center justify-between text-left">
        <span className="text-[13px] font-semibold">{name} - assets</span>
        <ChevronRight size={16} className="text-[#AAA]" />
      </button>
      <p className="mt-1 text-[26px] font-extrabold">{fmtMan(total)}</p>
      {total > 0 && (
        <p className="text-[12px] text-[#777]">Checking {fmtMan(assets.bank)} - Stocks {fmtMan(assets.stock)}</p>
      )}
      <button onClick={onOpenAssets} className="mt-4 w-full rounded-xl border border-[#E5E5E5] p-4 text-left">
        <div className="flex items-center justify-between">
          <span className="text-[13px] font-medium">Gifts reported for tax</span>
          <span className="flex items-center gap-1 text-[14px] font-bold">
            {fmtMan(assets.gift)} <ChevronRight size={14} className="text-[#AAA]" />
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full rounded-full bg-[#EEE]">
          <div className={`h-1.5 rounded-full ${assets.gift > LIMIT ? 'bg-[#D03030]' : 'bg-ink'}`} style={{ width: `${pct}%` }} />
        </div>
        <p className="mt-2 text-right text-[11px] text-[#777]">
          Gift deduction limit <span className="font-bold text-ink">20,000,000 KRW</span>
          {assets.gift > 0 && assets.gift <= LIMIT && <span> - left {fmtMan(LIMIT - assets.gift)}</span>}
        </p>
      </button>
    </div>
  );
}
