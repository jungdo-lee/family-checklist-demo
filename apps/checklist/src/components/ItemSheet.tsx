import { ExternalLink, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { STAGES, STATUS_LABEL, type Status } from '../data/types';
import type { Member } from '../data/types';
import { itemById } from '../data/checklist';
import { useItemState } from '../lib/checklist';
import { useChecklistStore } from '../store/useChecklistStore';
import { CategoryBadge, StatusBadge } from './Badges';
import { useToast } from './Toast';
import { linkFor } from '../data/links';
import { ExternalMock } from './ExternalMock';

const ORDER: Status[] = ['todo', 'in_progress', 'needs_check', 'planned', 'done'];

export function ItemSheet({ member, itemId, onClose }: { member: Member; itemId: string; onClose: () => void }) {
  const item = itemById(itemId);
  const { status, memo } = useItemState(member.stateKey, itemId);
  const setStatus = useChecklistStore((s) => s.setStatus);
  const setMemo = useChecklistStore((s) => s.setMemo);
  const toast = useToast();
  const [draft, setDraft] = useState(memo);
  const [mock, setMock] = useState(false);
  useEffect(() => setDraft(memo), [memo, itemId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  if (!item) return null;
  const site = linkFor(item);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative max-h-[88%] w-full max-w-[430px] overflow-y-auto rounded-t-[24px] bg-white px-5 pb-8 pt-3">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#DDD]" />
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <CategoryBadge category={item.category} />
            <span className="rounded-md bg-[#F0EEEA] px-2 py-0.5 text-[11px] font-medium text-[#666]">
              {member.chip} - {STAGES[item.profile][item.stageIndex]}
            </span>
            <StatusBadge status={status} />
          </div>
          <button onClick={onClose} aria-label="Close" className="-mr-1 p-1 text-[#999]">
            <X size={20} />
          </button>
        </div>
        <h2 className="keep-all mt-3 text-[20px] font-bold leading-snug">{item.title}</h2>
        <p className="keep-all mt-2 text-[14px] leading-relaxed text-[#666]">{item.description}</p>

        <p className="mt-6 text-[12px] font-semibold text-[#777]">Status</p>
        <div className="mt-2 grid grid-cols-5 gap-1 rounded-xl bg-[#F0EEEA] p-1">
          {ORDER.map((s) => (
            <button
              key={s}
              onClick={() => {
                setStatus(member.stateKey, itemId, s);
                if (s === 'done') toast('Done. The dashboard is updated');
              }}
              className={`rounded-lg py-2 text-[11px] font-semibold ${status === s ? 'bg-ink text-white shadow' : 'text-[#666]'}`}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>

        <p className="mt-5 text-[12px] font-semibold text-[#777]">Memo</p>
        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => draft !== memo && setMemo(member.stateKey, itemId, draft)}
          placeholder="Note the contact, due date, documents to check and so on"
          rows={3}
          className="mt-2 w-full resize-none rounded-xl border border-[#E5E5E5] px-3.5 py-3 text-[14px] outline-none focus:border-ink"
        />

        <button
          onClick={() => setMock(true)}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-ink py-3.5 text-[14px] font-semibold text-white"
        >
          Start now at {site.name} <ExternalLink size={15} />
        </button>
        <p className="mt-2 text-center text-[11px] text-[#AAA]">Opens a mock connection screen. Once connected, the item changes to in progress</p>
        <p className="mt-3 text-center text-[11px] text-[#AAA]">General information only, not tax, legal or insurance advice.</p>
      </div>
      {mock && (
        <ExternalMock
          siteName={site.name}
          siteUrl={site.url}
          taskTitle={item.title}
          onBack={() => setMock(false)}
          onConnect={() => {
            if (status === 'todo' || status === 'planned') setStatus(member.stateKey, itemId, 'in_progress');
            setMock(false);
            toast(`${site.name} connected. The item is now in progress`);
          }}
        />
      )}
    </div>
  );
}
