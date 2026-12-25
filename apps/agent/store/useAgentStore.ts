'use client';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { initialState, type FamilyState } from '@/lib/state';
import type { StateDiff } from '@/lib/diff';
import type { Ask, Outcome, Pending, SuggestedAction, TraceStep } from '@/lib/agent/events';

export interface UIMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  streaming?: boolean;
  error?: string;
  actions?: SuggestedAction[];
  pending?: Pending;
  pendingResolved?: 'approve' | 'reject' | 'skipped';
  // Server result after approval. processing right after approval, then updated by the outcome event
  pendingOutcome?: Outcome;
  // Changes an approved action made in Family Check (checklist, transactions, tasks this week)
  pendingDiff?: StateDiff;
  // When it ended as received or scheduled. Used to track work in progress (review -> payout)
  acceptedAt?: number;
  // The review ended and the checklist item was closed as done
  followedUp?: boolean;
  // Feedback left on this answer
  feedback?: 'up' | 'down';
  // 'Decide later': folds the card; reopen it from the waiting list
  held?: boolean;
  // Choices to show when the agent asks back
  ask?: Ask;
  steps?: TraceStep[];
  status?: string;
  // Text that came out before a tool call. Removed from the body but kept as a progress note so it does not vanish
  note?: string;
  // The user cut the response with 'Stop'
  stopped?: boolean;
  retry?: { text?: string; resume?: { messageId: string; toolUseId: string; decision: 'approve' | 'reject'; edits?: { amount?: number; member?: string } } };
}

export interface AuditEntry { id: string; at: string; request: string; steps: TraceStep[] }

interface AgentStore {
  family: FamilyState;
  history: unknown[];
  transcript: UIMessage[];
  trace: TraceStep[];
  audit: AuditEntry[];
  chip: string;
  view: 'customer' | 'operator';
  busy: boolean;
  // 'Do it later'was pressed for this task id -> date pressed (YYYY-MM-DD). Left out of One thing for today on that day only
  snoozed: Record<string, string>;
  snooze: (id: string, day: string) => void;
  setFamily: (f: FamilyState) => void;
  setHistory: (h: unknown[]) => void;
  pushMessage: (m: UIMessage) => void;
  patchMessage: (id: string, patch: Partial<UIMessage> | ((m: UIMessage) => Partial<UIMessage>)) => void;
  pushTrace: (s: TraceStep) => void;
  beginAudit: (request: string) => string;
  appendAudit: (id: string, step: TraceStep) => void;
  setChip: (c: string) => void;
  setView: (v: 'customer' | 'operator') => void;
  setBusy: (b: boolean) => void;
  resetAll: () => void;
}

export const useAgentStore = create<AgentStore>()(
  persist(
    (set) => ({
      family: initialState,
      history: [],
      transcript: [],
      trace: [],
      audit: [],
      chip: 'family',
      view: 'customer',
      busy: false,
      snoozed: {},
      snooze: (id, day) => set((s) => ({ snoozed: { ...s.snoozed, [id]: day } })),
      setFamily: (family) => set({ family }),
      setHistory: (history) => set({ history }),
      pushMessage: (m) => set((s) => ({ transcript: [...s.transcript, m] })),
      patchMessage: (id, patch) => set((s) => ({ transcript: s.transcript.map((m) => (m.id === id ? { ...m, ...(typeof patch === 'function' ? patch(m) : patch) } : m)) })),
      pushTrace: (step) => set((s) => ({ trace: [...s.trace.slice(-200), step] })),
      beginAudit: (request) => { const id = `a${Date.now()}`; set((s) => ({ audit: [...s.audit.slice(-100), { id, at: new Date().toISOString(), request, steps: [] }] })); return id; },
      appendAudit: (id, step) => set((s) => ({ audit: s.audit.map((a) => (a.id === id ? { ...a, steps: [...a.steps, step] } : a)) })),
      setChip: (chip) => set({ chip }),
      setView: (view) => set({ view }),
      setBusy: (busy) => set({ busy }),
      // 'Do it later'entries are cleared too, so One thing for today shows again after a reset
      resetAll: () => set({ family: initialState, history: [], transcript: [], trace: [], audit: [], busy: false, snoozed: {}, chip: 'family' }),
    }),
    { name: 'familycheck.agent.v2', partialize: (s) => ({ family: s.family, history: s.history, transcript: s.transcript.map((m) => ({ ...m, streaming: false, status: undefined })), audit: s.audit, chip: s.chip, view: s.view, snoozed: s.snoozed }) },
  ),
);
