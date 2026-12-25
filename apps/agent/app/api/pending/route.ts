import { listOpenPending, resolvePending } from '@/lib/mcp/gateway';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  // Even when several tabs poll, read Blob at most once every 5 seconds per instance
  return Response.json({ pending: await listOpenPending(5000) });
}

export async function POST(request: Request) {
  const { token, decision } = (await request.json()) as { token: string; decision: 'approve' | 'reject' };
  if (!token || (decision !== 'approve' && decision !== 'reject')) return Response.json({ ok: false, error: 'bad request' }, { status: 400 });
  return Response.json(await resolvePending(token, decision, 'app'));
}
