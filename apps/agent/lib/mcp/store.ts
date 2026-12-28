// Demo state, audit log and pending approvals shared by the web demo and external MCP calls.
// Saved as JSON in Vercel Blob (private); without a token it runs in memory.
import { get, put } from '@vercel/blob';
import { initialState, type FamilyState } from '../state';
import type { TraceStep } from '../agent/events';

export interface ExternalAudit { id: string; at: string; source: string; client?: string; request: string; steps: TraceStep[] }
export interface PendingAction { token: string; kind: 'consent' | 'approval'; tool: string; input: Record<string, unknown>; memberId?: string; summary: unknown; createdAt: string; auditId: string; client?: string; status?: 'pending' | 'approved' | 'rejected'; resolvedAt?: string; result?: unknown; next?: { token: string; kind: 'approval'; summary: unknown } }

const PATHS = { state: 'familycheck/state.json', audit: 'familycheck/audit.json', pending: 'familycheck/pending.json' } as const;
// In memory mode, keep the store on the process global so every route sees the same one even if modules are bundled separately
const mem: Record<string, unknown> = ((globalThis as { __familycheckMem?: Record<string, unknown> }).__familycheckMem ??= {});
const enabled = () => !!process.env.BLOB_READ_WRITE_TOKEN;

// Per-instance cache that cuts Blob calls. Within maxAgeMs, Blob is not read again. Writes update the cache too
const cache: Record<string, { at: number; data: unknown }> = ((globalThis as { __familycheckCache?: Record<string, { at: number; data: unknown }> }).__familycheckCache ??= {});

async function readJSON<T>(path: string, fallback: T, maxAgeMs = 0): Promise<T> {
  if (!enabled()) return (mem[path] as T) ?? fallback;
  const c = cache[path];
  if (maxAgeMs > 0 && c && Date.now() - c.at < maxAgeMs) return structuredClone(c.data) as T;
  try {
    const r = await get(path, { access: 'private', useCache: false });
    if (!r) return fallback;
    const data = JSON.parse(await new Response(r.stream).text()) as T;
    cache[path] = { at: Date.now(), data };
    return structuredClone(data);
  } catch {
    return fallback;
  }
}

async function writeJSON(path: string, data: unknown) {
  if (!enabled()) { mem[path] = data; return; }
  await put(path, JSON.stringify(data), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  cache[path] = { at: Date.now(), data: structuredClone(data) };
}

// Read, change and write one file, one caller at a time. Without this, two requests read the same old copy and the second write drops the change of the first.
// It orders the callers inside one server instance. Several instances writing the same Blob file can still lose a change
const queues: Record<string, Promise<unknown>> = ((globalThis as { __familycheckQueues?: Record<string, Promise<unknown>> }).__familycheckQueues ??= {});
function update<T>(path: string, fallback: T, change: (current: T) => T | Promise<T>): Promise<T> {
  const run = (queues[path] ?? Promise.resolve()).then(async () => {
    const next = await change(await readJSON(path, fallback));
    await writeJSON(path, next);
    return next;
  });
  queues[path] = run.catch(() => undefined);
  return run;
}

export const loadState = () => readJSON<FamilyState>(PATHS.state, initialState);
// The change gets the latest state, so a tool that runs inside it never works from a stale copy
export const updateState = (change: (s: FamilyState) => FamilyState | Promise<FamilyState>) => update(PATHS.state, initialState, change);
export const loadAudit = () => readJSON<ExternalAudit[]>(PATHS.audit, []);
export const appendAudit = (entry: ExternalAudit) => update<ExternalAudit[]>(PATHS.audit, [], (all) => [...all.slice(-199), entry]);
// Reads that may be slightly stale, such as screen polling, pass maxAgeMs to use the cache. Reads before a write, such as handling an approval, use the default 0 (always fresh)
export const loadPending = (maxAgeMs = 0) => readJSON<Record<string, PendingAction>>(PATHS.pending, {}, maxAgeMs);
export const updatePending = (change: (p: Record<string, PendingAction>) => Record<string, PendingAction>) => update(PATHS.pending, {}, change);
export async function resetAll() { await writeJSON(PATHS.state, initialState); await writeJSON(PATHS.audit, []); await writeJSON(PATHS.pending, {}); }
// Record of approved actions (one file per approval). Used to check the result after a dropped connection and to prevent running twice
const EXEC_ID = /^[A-Za-z0-9_-]{1,100}$/;
export async function saveExecution(id: string, e: unknown) { if (EXEC_ID.test(id)) await writeJSON(`familycheck/exec/${id}.json`, e); }
// Creates the record only when there is none yet, and says whether this caller created it. This is what lets one of several concurrent approvals run.
// Any failure counts as 'not created': when in doubt, nothing runs
export async function claimExecution(id: string, e: unknown): Promise<boolean> {
  if (!EXEC_ID.test(id)) return false;
  const path = `familycheck/exec/${id}.json`;
  if (!enabled()) { if (mem[path]) return false; mem[path] = e; return true; }
  try {
    await put(path, JSON.stringify(e), { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' });
    cache[path] = { at: Date.now(), data: structuredClone(e) };
    return true;
  } catch {
    return false;
  }
}
export async function loadExecution<T>(id: string): Promise<T | null> { return EXEC_ID.test(id) ? readJSON<T | null>(`familycheck/exec/${id}.json`, null) : null; }
// Family state per visitor. The Family Check app (do it yourself) and the agent (acts for you) read and write the same file
export interface SharedFamily { state: Partial<FamilyState>; updatedAt: number }
const FAMILY_ID = /^[A-Za-z0-9_-]{8,64}$/;
export const validFamilyId = (id: string) => FAMILY_ID.test(id);
export const loadFamily = (id: string) => readJSON<SharedFamily | null>(`familycheck/families/${id}.json`, null);
export const saveFamily = (id: string, f: SharedFamily) => writeJSON(`familycheck/families/${id}.json`, f);
// 9. Cache of first answers to sample questions (read-only answers). The key changes with each deployment, so prompt and model changes apply at once
export const loadCachedAnswer = (key: string) => readJSON<unknown[] | null>(`familycheck/cache/${key}.json`, null);
export const saveCachedAnswer = (key: string, events: unknown[]) => writeJSON(`familycheck/cache/${key}.json`, events);
// 8. User feedback (latest 500)
export interface Feedback { id: string; at: string; rating: 'up' | 'down'; question: string; answer: string; comment?: string }
export const loadFeedback = () => readJSON<Feedback[]>('familycheck/feedback.json', []);
export const appendFeedback = (f: Feedback) => update<Feedback[]>('familycheck/feedback.json', [], (all) => [...all.slice(-499), f]);
export const storageMode = () => (enabled() ? 'vercel-blob' : 'memory');
