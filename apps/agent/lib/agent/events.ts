import type { FamilyState } from '../state';

export type Phase = 'identity' | 'intent' | 'consent' | 'policy' | 'tool' | 'approval' | 'response';

export interface TraceStep {
  id: string;
  phase: Phase;
  title: string;
  detail?: string;
  status: 'ok' | 'warn' | 'block' | 'pending';
  ms?: number;
  source?: string;
  input?: unknown;
  output?: unknown;
}

export interface ApprovalSummary {
  title: string;
  lines: { label: string; before?: string; after: string }[];
  reversible: boolean;
  // What undo means for each action. Without it, a general text based on reversible is shown
  undo?: string;
  onBehalfOf: string;
  source: string;
}

// Values that can be edited on the approval card. Amounts are in units of 10,000 KRW
export interface PendingEdit {
  amount?: { value: number | null; max?: number };
  member?: { value: string | null; options: string[]; label: string };
}

export interface Pending {
  toolUseId: string;
  kind: 'consent' | 'approval';
  tool: string;
  input: Record<string, unknown>;
  memberId?: string;
  summary: ApprovalSummary;
  edit?: PendingEdit;
  edited?: boolean;
  // Values the user changed on the card (cumulative). The original request stays in the history; these apply only at execution
  edits?: { amount?: number; member?: string };
}

// Kinds of choices shown when the agent asks back
export interface Ask {
  kind: 'confirm' | 'choice' | 'member' | 'account' | 'amount';
  question?: string;
  options?: string[];
  memberIds?: string[];
  amountPresets?: number[];
}

// Result after approval. processing -> accepted (received, scheduled, under review) | done | failed
// unknown: the connection dropped, so we do not know whether it ran. retry: 'execute'means there is no record of it running, so it can run again
export interface Outcome { status: 'processing' | 'accepted' | 'done' | 'failed' | 'unknown'; label: string; receipt?: string; next?: string; detail?: string; retry?: 'execute'; itemId?: string }

export interface SuggestedAction { label: string; prompt?: string; href?: string }

export type AgentEvent =
  | { type: 'trace'; step: TraceStep }
  | { type: 'text'; delta: string }
  | { type: 'text_reset' }
  | { type: 'state'; state: FamilyState }
  | { type: 'pending'; pending: Pending }
  | { type: 'outcome'; outcome: Outcome }
  | { type: 'ask'; ask: Ask }
  | { type: 'actions'; actions: SuggestedAction[] }
  | { type: 'done'; messages: unknown[] }
  | { type: 'error'; message: string };

export interface AgentRequest {
  text?: string;
  chip: string;
  state: FamilyState;
  messages: unknown[];
  resume?: { toolUseId: string; decision: 'approve' | 'reject' | 'edit'; edits?: { amount?: number; member?: string } };
}
