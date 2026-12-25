import { useEffect, useState } from 'react';
import { useChecklistStore } from '../store/useChecklistStore';

// App link: exchanges the same family state using the family ID passed from Family Check Agent.
// Without a family ID (opened directly) it works only inside this browser
const KEY = 'familycheck.family.v1';
const SEEN = 'familycheck.family.seen.v1';
const ID = /^[A-Za-z0-9_-]{8,64}$/;
export const agentUrl = () => (import.meta.env.VITE_AGENT_URL ?? 'http://localhost:3100');

function readId(): string | null {
  try {
    const fromUrl = new URLSearchParams(window.location.search).get('family');
    if (fromUrl && ID.test(fromUrl)) { localStorage.setItem(KEY, fromUrl); return fromUrl; }
    const saved = localStorage.getItem(KEY);
    return saved && ID.test(saved) ? saved : null;
  } catch { return null; }
}

const seen = () => { try { return Number(localStorage.getItem(SEEN) ?? 0); } catch { return 0; } };
const setSeen = (t: number) => { try { localStorage.setItem(SEEN, String(t)); } catch { /* ignore */ } };
const shared = () => { const { states, connected, assets, stageOverride, events } = useChecklistStore.getState(); return { states, connected, assets, stageOverride, events }; };
let applying = false;

async function pull(id: string) {
  try {
    const r = await fetch(`${agentUrl()}/api/family/${id}`, { cache: 'no-store' });
    const d = (await r.json()) as { state: Record<string, unknown>; updatedAt: number } | null;
    if (!d || d.updatedAt <= seen()) return;
    const s = d.state as Partial<ReturnType<typeof shared>>;
    applying = true;
    useChecklistStore.setState({ states: s.states ?? {}, connected: s.connected ?? {}, assets: s.assets ?? {}, stageOverride: s.stageOverride ?? {}, events: s.events ?? [] });
    applying = false;
    setSeen(d.updatedAt);
  } catch { applying = false; }
}

async function push(id: string) {
  try {
    const r = await fetch(`${agentUrl()}/api/family/${id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ state: shared() }) });
    if (r.ok) setSeen(((await r.json()) as { updatedAt: number }).updatedAt);
  } catch { /* Sent again on the next change */ }
}

// Called once by the app. Returns the connected family ID (or null)
export function useFamilySync() {
  const [id] = useState(readId);
  useEffect(() => {
    if (!id) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsub = useChecklistStore.subscribe((s, prev) => {
      if (applying) return;
      if (s.states === prev.states && s.connected === prev.connected && s.assets === prev.assets && s.stageOverride === prev.stageOverride && s.events === prev.events) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => push(id), 600);
    });
    const onVisible = () => { if (document.visibilityState === 'visible') pull(id); };
    const onFocus = () => pull(id);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onFocus);
    pull(id);
    return () => { unsub(); if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', onVisible); window.removeEventListener('focus', onFocus); };
  }, [id]);
  return id;
}
