import { appendFeedback, loadFeedback } from '@/lib/mcp/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const cut = (v: unknown, n: number) => (typeof v === 'string' ? v.slice(0, n) : '');

export async function GET() {
  return Response.json({ entries: (await loadFeedback()).slice().reverse() });
}

export async function POST(req: Request) {
  let b: Record<string, unknown>;
  try { b = await req.json(); } catch { return Response.json({ error: 'invalid json' }, { status: 400 }); }
  if (b.rating !== 'up' && b.rating !== 'down') return Response.json({ error: 'rating required' }, { status: 400 });
  await appendFeedback({ id: `fb${Date.now()}`, at: new Date().toISOString(), rating: b.rating, question: cut(b.question, 200), answer: cut(b.answer, 300), comment: cut(b.comment, 300) || undefined });
  return Response.json({ ok: true });
}
