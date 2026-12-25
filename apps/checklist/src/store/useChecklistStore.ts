import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ItemState, Status } from '../data/types';

export interface Assets {
  bank: number; // units of 10,000 KRW
  stock: number;
  gift: number;
}

export interface UserEvent {
  id: string;
  date: string; // MM.DD
  title: string;
}

interface ChecklistStore {
  states: Record<string, Record<string, ItemState>>;
  connected: Record<string, string>; // stateKey -> last check time (ISO)
  assets: Record<string, Assets>;
  stageOverride: Record<string, number>;
  events: UserEvent[];
  setStatus: (stateKey: string, itemId: string, status: Status) => void;
  setStatuses: (stateKey: string, entries: [string, Status][]) => void;
  setMemo: (stateKey: string, itemId: string, memo: string) => void;
  setConnected: (stateKey: string) => void;
  setAssets: (memberId: string, assets: Assets) => void;
  setStage: (memberId: string, stage: number) => void;
  addEvent: (date: string, title: string) => void;
  removeEvent: (id: string) => void;
  reset: () => void;
}

const initial = { states: {}, connected: {}, assets: {}, stageOverride: {}, events: [] };

export const useChecklistStore = create<ChecklistStore>()(
  persist(
    (set) => ({
      ...initial,
      setStatus: (stateKey, itemId, status) =>
        set((s) => ({
          states: {
            ...s.states,
            [stateKey]: { ...s.states[stateKey], [itemId]: { ...s.states[stateKey]?.[itemId], status } },
          },
        })),
      setStatuses: (stateKey, entries) =>
        set((s) => {
          const next = { ...s.states[stateKey] };
          for (const [itemId, status] of entries) next[itemId] = { ...next[itemId], status };
          return { states: { ...s.states, [stateKey]: next } };
        }),
      setMemo: (stateKey, itemId, memo) =>
        set((s) => ({
          states: {
            ...s.states,
            [stateKey]: {
              ...s.states[stateKey],
              [itemId]: { status: s.states[stateKey]?.[itemId]?.status ?? 'todo', memo },
            },
          },
        })),
      setConnected: (stateKey) => set((s) => ({ connected: { ...s.connected, [stateKey]: new Date().toISOString() } })),
      setAssets: (memberId, assets) => set((s) => ({ assets: { ...s.assets, [memberId]: assets } })),
      setStage: (memberId, stage) => set((s) => ({ stageOverride: { ...s.stageOverride, [memberId]: stage } })),
      addEvent: (date, title) =>
        set((s) => ({ events: [...s.events, { id: `u${Date.now()}`, date, title }] })),
      removeEvent: (id) => set((s) => ({ events: s.events.filter((e) => e.id !== id) })),
      reset: () => set({ ...initial }),
    }),
    { name: 'familycheck.state.v1' },
  ),
);
