'use client';
import { useAgentStore } from '@/store/useAgentStore';
import { CHECKLIST_URL } from '@/lib/config';

// App link: the agent and the Family Check app share the same family state through a family ID per visitor
const KEY = 'familycheck.family.v1';
const SEEN = 'familycheck.family.seen.v1';

export const checklistUrl = () => CHECKLIST_URL;

export function familyId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) { id = `f${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`; localStorage.setItem(KEY, id); }
    return id;
  } catch { return ''; }
}

// Link to the same family in the Family Check app. With memberId it goes straight to that member
export const checklistLink = (memberId?: string) => `${checklistUrl()}${memberId ? `/member/${memberId}` : '/'}?family=${familyId()}`;

const seen = () => { try { return Number(localStorage.getItem(SEEN) ?? 0); } catch { return 0; } };
const setSeen = (t: number) => { try { localStorage.setItem(SEEN, String(t)); } catch { /* ignore */ } };
let applying = false;

async function pull() {
  const id = familyId();
  if (!id) return;
  try {
    const r = await fetch(`/api/family/${id}`, { cache: 'no-store' });
    const d = (await r.json()) as { state: Record<string, unknown>; updatedAt: number } | null;
    if (!d) { await push(); return; }
    if (d.updatedAt <= seen()) return;
    applying = true;
    const s = useAgentStore.getState();
    s.setFamily({ ...s.family, ...d.state });
    applying = false;
    setSeen(d.updatedAt);
  } catch { applying = false; }
}

async function push() {
  const id = familyId();
  if (!id) return;
  try {
    const r = await fetch(`/api/family/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: useAgentStore.getState().family }) });
    if (r.ok) setSeen(((await r.json()) as { updatedAt: number }).updatedAt);
  } catch { /* Sent again on the next change */ }
}

// Started once by the page. Pulls at start and when the page becomes visible again; pushes family state changes after a short delay
export function startFamilySync() {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const unsub = useAgentStore.subscribe((s, prev) => {
    if (applying || s.family === prev.family) return;
    if (timer) clearTimeout(timer);
    timer = setTimeout(push, 600);
  });
  const onVisible = () => { if (document.visibilityState === 'visible') pull(); };
  document.addEventListener('visibilitychange', onVisible);
  window.addEventListener('focus', pull);
  pull();
  return () => { unsub(); if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', pull); };
}
