import { STAGES, type ItemState, type Member, type Status } from './data/types';
import { memberById, members } from './data/members';
import { seedState } from './data/seedState';

export interface Assets { bank: number; stock: number; gift: number }
export interface UserEvent { id: string; date: string; title: string }
export interface Consent { read: boolean; execute: boolean }
export interface LedgerEntry { id: string; at: string; type: string; title: string; amount: number; memberId: string }

export interface FamilyState {
  states: Record<string, Record<string, ItemState>>;
  connected: Record<string, string>;
  assets: Record<string, Assets>;
  stageOverride: Record<string, number>;
  events: UserEvent[];
  consents: Record<string, Consent>;
  balances?: Record<string, number>;
  ledger?: LedgerEntry[];
}

export const initialState: FamilyState = {
  states: {},
  connected: {},
  assets: {},
  stageOverride: {},
  events: [],
  ledger: [],
  consents: {
    me: { read: true, execute: true },
    spouse: { read: true, execute: true },
    parents: { read: true, execute: false },
    first: { read: true, execute: true },
  },
};

export const TODAY = new Date(2026, 9, 8);
export const GIFT_LIMIT = 2000;
export const EMPTY_ASSETS: Assets = { bank: 0, stock: 0, gift: 0 };

export function resolveStatus(state: FamilyState, stateKey: string, itemId: string): Status {
  return state.states[stateKey]?.[itemId]?.status ?? seedState[stateKey]?.[itemId] ?? 'todo';
}

export function memberWithStage(state: FamilyState, id: string): Member | undefined {
  const m = memberById(id);
  return m ? { ...m, currentStage: state.stageOverride[id] ?? m.currentStage } : undefined;
}

export function allMembers(state: FamilyState): Member[] {
  return members.map((m) => memberWithStage(state, m.id)!);
}

export const PROFILE_MEMBER: Record<string, string> = { parent: 'parents', couple: 'me', child: 'first' };

export function stageName(member: Member, index: number) {
  return STAGES[member.profile][index] ?? '';
}

export function parseMMDD(s: string, year = TODAY.getFullYear()) {
  const [m, d] = s.split('.').map(Number);
  return new Date(year, m - 1, d);
}

export function ddayOf(date: string) {
  return Math.round((parseMMDD(date).getTime() - TODAY.getTime()) / 86400000);
}

// Stored amounts are in units of 10,000 KRW
export function fmtMan(n: number) {
  return `${(n * 10000).toLocaleString('en-US')} KRW`;
}
