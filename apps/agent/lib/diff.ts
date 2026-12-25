import { STATUS_LABEL } from './data/types';
import { itemById } from './data/checklist';
import { resolveStatus, fmtMan, PROFILE_MEMBER, type FamilyState } from './state';
import { openTasks } from './today';

export interface StateDiff {
  items: { itemId: string; title: string; who: string; memberId: string; before: string; after: string; done: boolean }[];
  ledger: { title: string; amount: string }[];
  tasks?: { before: number; after: number };
}

const WHO: Record<string, string> = { parent: 'Parents', couple: 'Couple', child: 'First child' };

// Compares the family state before and after an approved action and builds the changes shown on the receipt
export function diffState(before: FamilyState, after: FamilyState): StateDiff {
  const items: StateDiff['items'] = [];
  for (const key of new Set([...Object.keys(before.states), ...Object.keys(after.states)])) {
    for (const id of Object.keys(after.states[key] ?? {})) {
      const b = resolveStatus(before, key, id);
      const a = resolveStatus(after, key, id);
      const it = itemById(id);
      if (a === b || !it) continue;
      items.push({ itemId: id, title: it.title, who: WHO[it.profile] ?? '', memberId: PROFILE_MEMBER[it.profile] ?? 'me', before: STATUS_LABEL[b], after: STATUS_LABEL[a], done: a === 'done' });
    }
  }
  const known = new Set((before.ledger ?? []).map((l) => l.id));
  const ledger = (after.ledger ?? []).filter((l) => !known.has(l.id)).map((l) => ({ title: l.title, amount: l.amount ? fmtMan(l.amount) : '' }));
  const tb = openTasks(before).length;
  const ta = openTasks(after).length;
  return { items, ledger, tasks: tb !== ta ? { before: tb, after: ta } : undefined };
}

export const isEmptyDiff = (d?: StateDiff) => !d || (d.items.length === 0 && d.ledger.length === 0 && !d.tasks);
