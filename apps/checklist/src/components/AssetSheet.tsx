import { useState } from 'react';
import { useChecklistStore, type Assets } from '../store/useChecklistStore';
import { fmtMan } from '../lib/members';
import { Sheet } from './Sheet';
import { useToast } from './Toast';

const FIELDS: { key: keyof Assets; label: string; hint: string }[] = [
  { key: 'bank', label: 'Checking account', hint: 'Deposits and savings in the child\'s name' },
  { key: 'stock', label: 'Stock account', hint: 'Stocks, ETFs and funds in the child\'s name' },
  { key: 'gift', label: 'Reported gifts', hint: 'Total gifts reported to Hometax' },
];

export function AssetSheet({ memberId, name, assets, onClose }: { memberId: string; name: string; assets: Assets; onClose: () => void }) {
  const [draft, setDraft] = useState<Assets>(assets);
  const setAssets = useChecklistStore((s) => s.setAssets);
  const toast = useToast();
  const total = draft.bank + draft.stock;
  return (
    <Sheet title={`${name} - assets`} onClose={onClose}>
      <p className="mt-1 text-[13px] text-[#666]">Enter amounts in units of 10,000 KRW. Total {fmtMan(total)}</p>
      <div className="mt-4 space-y-3">
        {FIELDS.map((f) => (
          <label key={f.key} className="block rounded-xl border border-[#E5E5E5] px-4 py-3">
            <span className="text-[12px] font-semibold text-[#777]">{f.label}</span>
            <span className="ml-2 text-[11px] text-[#AAA]">{f.hint}</span>
            <div className="mt-1 flex items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                value={draft[f.key] || ''}
                placeholder="0"
                onChange={(e) => setDraft({ ...draft, [f.key]: Math.max(0, Number(e.target.value) || 0) })}
                className="w-full text-[18px] font-bold outline-none"
              />
              <span className="text-[13px] text-[#777]">x 10,000 KRW</span>
            </div>
          </label>
        ))}
      </div>
      {draft.gift > 2000 && (
        <p className="mt-3 rounded-xl bg-[#FDE4E4] px-4 py-2.5 text-[12px] text-[#D03030]">
          This is above the gift deduction limit of 20,000,000 KRW. The excess needs a gift tax return.
        </p>
      )}
      <button
        onClick={() => { setAssets(memberId, draft); toast('Assets saved'); onClose(); }}
        className="mt-5 w-full rounded-xl bg-ink py-3.5 text-[14px] font-semibold text-white"
      >
        Save
      </button>
    </Sheet>
  );
}
