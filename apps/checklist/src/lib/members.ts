import { memberById, members } from '../data/members';
import type { Member } from '../data/types';
import { useChecklistStore } from '../store/useChecklistStore';

export function useMembers(): Member[] {
  const override = useChecklistStore((s) => s.stageOverride);
  return members.map((m) => ({ ...m, currentStage: override[m.id] ?? m.currentStage }));
}

export function useMember(id: string): Member | undefined {
  const override = useChecklistStore((s) => s.stageOverride);
  const m = memberById(id);
  return m ? { ...m, currentStage: override[m.id] ?? m.currentStage } : undefined;
}

// Stored amounts are in units of 10,000 KRW
export function fmtMan(n: number) {
  return `${(n * 10000).toLocaleString('en-US')} KRW`;
}

export const TODAY = new Date(2026, 9, 8); // Demo reference date 2026-10-08

export function parseMMDD(s: string, year = TODAY.getFullYear()) {
  const [m, d] = s.split('.').map(Number);
  return new Date(year, m - 1, d);
}
