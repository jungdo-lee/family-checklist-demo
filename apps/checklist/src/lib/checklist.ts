import { useChecklistStore } from '../store/useChecklistStore';
import { seedState } from '../data/seedState';
import { itemsFor } from '../data/checklist';
import type { ChecklistItem, ItemState, Member, Status } from '../data/types';

export type ItemWithState = ChecklistItem & { status: Status; memo: string };

export function resolveState(
  states: Record<string, Record<string, ItemState>>,
  stateKey: string,
  itemId: string,
): { status: Status; memo: string } {
  const saved = states[stateKey]?.[itemId];
  return {
    status: saved?.status ?? seedState[stateKey]?.[itemId] ?? 'todo',
    memo: saved?.memo ?? '',
  };
}

export function useItemState(stateKey: string, itemId: string) {
  const states = useChecklistStore((s) => s.states);
  return resolveState(states, stateKey, itemId);
}

export function useStageItems(member: Member, stageIndex: number): ItemWithState[] {
  const states = useChecklistStore((s) => s.states);
  return itemsFor(member.profile, stageIndex).map((item) => ({
    ...item,
    ...resolveState(states, member.stateKey, item.id),
  }));
}

export function countBy(items: ItemWithState[]) {
  const done = items.filter((i) => i.status === 'done').length;
  const todo = items.filter((i) => i.status === 'todo').length;
  return { total: items.length, done, todo };
}
