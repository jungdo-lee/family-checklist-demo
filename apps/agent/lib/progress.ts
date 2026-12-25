'use client';
import { useEffect, useState } from 'react';
import { useAgentStore, type UIMessage } from '@/store/useAgentStore';
import { memberById } from '@/lib/data/members';
import { itemById } from '@/lib/data/checklist';
import { PROFILE_MEMBER } from '@/lib/state';

// Tracks work in progress: gathers actions that ended as received, under review or scheduled, and shows them through to the next step.
// In this demo a review ends 1 minute after it is received (a real service would query the insurance core system)
export const REVIEW_MS = 60_000;

export interface Progress { id: string; title: string; receipt?: string; status: string; detail?: string; done: boolean }

const line = (m: UIMessage, label: string) => m.pending?.summary.lines.find((l) => l.label === label)?.after;

export function progressOf(m: UIMessage, now: number): Progress {
  const p = m.pending!;
  const o = m.pendingOutcome!;
  const reviewed = now - (m.acceptedAt ?? now) >= REVIEW_MS;
  const base = { id: m.id, title: p.summary.title, receipt: o.receipt };
  if (p.tool === 'submit_claim') return reviewed
    ? { ...base, status: 'Insurance claim paid', detail: [line(m, 'Estimated amount'), line(m, 'Deposit account') && `paid to ${line(m, 'Deposit account')}`].filter(Boolean).join(' - '), done: true }
    : { ...base, status: 'Claim under review', detail: o.next, done: false };
  if (p.tool === 'enroll_product') return reviewed
    ? { ...base, status: 'Policy issued', detail: line(m, 'Product'), done: true }
    : { ...base, status: 'Enrollment under review', detail: o.next, done: false };
  return { ...base, status: o.label, detail: o.next, done: false };
}

export const trackedOf = (transcript: UIMessage[]) => transcript.filter((m) => m.pending && m.pendingResolved === 'approve' && m.pendingOutcome?.status === 'accepted');

// Recalculates the work in progress (waiting for approval + in progress after receipt) every 5 seconds. Stops when there is none
export function useProgress() {
  const transcript = useAgentStore((s) => s.transcript);
  const [now, setNow] = useState(() => Date.now());
  const tracked = trackedOf(transcript).map((m) => progressOf(m, now));
  const running = tracked.some((t) => !t.done);
  useEffect(() => { if (!running) return; const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, [running]);
  return tracked;
}

// When a review ends (payout, policy issued), the checklist item that was set to 'In progress'on receipt is closed as 'Done'. Done only once
export function useProgressFollowUp() {
  const tracked = useProgress();
  useEffect(() => {
    const s = useAgentStore.getState();
    for (const t of tracked) {
      const m = s.transcript.find((x) => x.id === t.id);
      if (!t.done || !m || m.followedUp) continue;
      // Closes the checklist item named in the result (or, if none, the item set to 'In progress'on receipt)
      const ids = new Set([m.pendingOutcome?.itemId, ...(m.pendingDiff?.items ?? []).filter((it) => it.after === 'In progress').map((it) => it.itemId)].filter((x): x is string => !!x));
      let family = useAgentStore.getState().family;
      for (const id of ids) {
        const item = itemById(id);
        const key = item && memberById(PROFILE_MEMBER[item.profile])?.stateKey;
        if (!key) continue;
        family = { ...family, states: { ...family.states, [key]: { ...family.states[key], [id]: { status: 'done', memo: `${t.status}${t.receipt ? ` - ${t.receipt}` : ''}` } } } };
      }
      if (ids.size) s.setFamily(family);
      s.patchMessage(m.id, { followedUp: true });
    }
  }, [tracked]);
}
