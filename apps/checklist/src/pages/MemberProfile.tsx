import { ChevronRight, RotateCcw } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { Navigate, useParams, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { StageTabs } from '../components/StageTabs';
import { InsightCard } from '../components/InsightCard';
import { ConnectCard } from '../components/ConnectCard';
import { ConnectSheet } from '../components/ConnectSheet';
import { ChildAssetCard } from '../components/ChildAssetCard';
import { AssetSheet } from '../components/AssetSheet';
import { StageSheet } from '../components/StageSheet';
import { CategorySection } from '../components/CategorySection';
import { ItemSheet } from '../components/ItemSheet';
import { useToast } from '../components/Toast';
import { memberById } from '../data/members';
import { insights } from '../data/insights';
import { itemById } from '../data/checklist';
import { CATEGORY_ORDER, STAGES, type Category } from '../data/types';
import { countBy, useStageItems } from '../lib/checklist';
import { useMember } from '../lib/members';
import { useChecklistStore } from '../store/useChecklistStore';

const EMPTY_ASSETS = { bank: 0, stock: 0, gift: 0 };

export function MemberProfile() {
  const { id = '' } = useParams();
  if (!memberById(id)) return <Navigate to="/" replace />;
  return <Profile key={id} memberId={id} />;
}

function Profile({ memberId }: { memberId: string }) {
  const member = useMember(memberId)!;
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const reset = useChecklistStore((s) => s.reset);
  const connectedAt = useChecklistStore((s) => s.connected[member.stateKey]);
  const assets = useChecklistStore((s) => s.assets[member.id]) ?? EMPTY_ASSETS;
  const stages = STAGES[member.profile];
  const openItemId = params.get('item');
  const openItem = openItemId ? itemById(openItemId) : undefined;

  const stageParam = Number(params.get('stage'));
  const initialStage = params.has('stage') && !Number.isNaN(stageParam)
    ? stageParam
    : openItem && openItem.profile === member.profile
      ? openItem.stageIndex
      : member.currentStage;
  const [stage, setStage] = useState(initialStage);
  const [onlyOpen, setOnlyOpen] = useState(false);
  const [catFilter, setCatFilter] = useState<Category | 'all'>('all');
  const [sheet, setSheet] = useState<'connect' | 'assets' | 'stage' | null>(null);
  const closeSheet = useCallback(() => setSheet(null), []);

  const items = useStageItems(member, stage);
  const currentItems = useStageItems(member, member.currentStage);
  const { total } = countBy(items);
  const categories = CATEGORY_ORDER.filter((c) => items.some((i) => i.category === c));
  const visible = useMemo(
    () => items.filter((i) => (catFilter === 'all' || i.category === catFilter) && (!onlyOpen || i.status !== 'done')),
    [items, catFilter, onlyOpen],
  );

  const open = useCallback(
    (itemId: string) => {
      const target = itemById(itemId);
      if (target && target.stageIndex !== stage) setStage(target.stageIndex);
      setParams({ item: itemId }, { replace: true });
    },
    [setParams, stage],
  );
  const close = useCallback(() => setParams({}, { replace: true }), [setParams]);

  const insight = insights[member.id];
  const isChild = member.profile === 'child';
  const isCurrent = stage === member.currentStage;
  const nextStage = stage + 1 < stages.length ? stages[stage + 1] : null;

  return (
    <>
      <AppHeader active={member.id}>
        <div className="mt-5 flex items-center gap-3">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F3D7C3] text-[28px]">{member.avatar}</span>
          <div>
            <p className="text-[18px] font-bold">{member.name}</p>
            <p className="mt-0.5 text-[12px] text-white/60">{member.ageLabel}</p>
          </div>
        </div>
        <StageTabs stages={stages} current={member.currentStage} selected={stage} onSelect={(i) => { setStage(i); setCatFilter('all'); }} />
        <p className="mt-2 text-[11px] text-white/50">
          {member.stageHint ?? 'The stage changes as the child grows'} -{' '}
          <button onClick={() => setSheet('stage')} className="underline">Update status</button>
        </p>
      </AppHeader>

      <main className="space-y-4 px-4 pb-14 pt-4">
        {!isCurrent && (
          <div className="flex items-center justify-between rounded-xl bg-[#FFF1E8] px-4 py-2.5 text-[12px] text-[#B2521A]">
            <span>{stages[stage]} (preview)</span>
            <button onClick={() => setStage(member.currentStage)} className="font-semibold underline">Go to current stage</button>
          </div>
        )}

        {isChild && <ChildAssetCard name={member.name} assets={assets} onOpenAssets={() => setSheet('assets')} />}
        {insight && isCurrent && <InsightCard insight={insight} onOpen={open} />}
        {isCurrent && (
          <ConnectCard
            todoCount={countBy(currentItems).todo}
            label={member.connectLabel}
            connectedAt={connectedAt}
            onConnect={() => setSheet('connect')}
          />
        )}

        <section className="pt-2">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[18px] font-bold">Checklist</h2>
            <button onClick={() => setOnlyOpen((v) => !v)} className={`text-[12px] ${onlyOpen ? 'font-semibold text-ink underline' : 'text-[#777]'}`}>
              Unfinished only
            </button>
          </div>
          <div className="no-scrollbar mt-2 flex gap-5 overflow-x-auto border-b border-[#E5E3DE] px-1">
            {[{ key: 'all' as const, label: 'All', n: total }, ...categories.map((c) => ({ key: c, label: c, n: items.filter((i) => i.category === c).length }))].map((t) => (
              <button
                key={t.key}
                onClick={() => setCatFilter(t.key)}
                className={`shrink-0 whitespace-nowrap pb-2 text-[13px] ${catFilter === t.key ? 'border-b-2 border-ink font-bold text-ink' : 'text-[#888]'}`}
              >
                {t.label} <span className={catFilter === t.key ? '' : 'text-[#AAA]'}>{t.n}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 space-y-3">
            {categories
              .filter((c) => catFilter === 'all' || c === catFilter)
              .map((c) => {
                const list = visible.filter((i) => i.category === c);
                return list.length ? <CategorySection key={c} category={c} items={list} onOpen={open} /> : null;
              })}
            {visible.length === 0 && (
              <div className="rounded-2xl bg-white p-6 text-center text-[13px] text-[#777]">All items in this stage are done</div>
            )}
          </div>
        </section>

        {nextStage && (
          <button
            onClick={() => { setStage(stage + 1); setCatFilter('all'); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
            className="flex w-full items-center justify-between rounded-2xl border border-[#E5E3DE] bg-white px-5 py-4 text-left"
          >
            <div>
              <p className="text-[13px] text-[#777]">Preview the next stage</p>
              <p className="mt-0.5 text-[16px] font-bold">{nextStage}</p>
            </div>
            <ChevronRight size={18} className="text-[#AAA]" />
          </button>
        )}

        <button
          onClick={() => { reset(); setStage(memberById(memberId)!.currentStage); toast('Demo data reset'); }}
          className="mx-auto flex items-center gap-1 pt-2 text-[11px] text-[#AAA]"
        >
          <RotateCcw size={11} /> Reset demo data
        </button>
      </main>

      {openItem && <ItemSheet member={member} itemId={openItem.id} onClose={close} />}
      {sheet === 'connect' && <ConnectSheet member={member} items={currentItems} onClose={closeSheet} />}
      {sheet === 'assets' && <AssetSheet memberId={member.id} name={member.name} assets={assets} onClose={closeSheet} />}
      {sheet === 'stage' && <StageSheet member={member} onClose={closeSheet} onChanged={(i) => { setStage(i); setCatFilter('all'); }} />}
    </>
  );
}
