import { loadAudit, storageMode } from '@/lib/mcp/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const entries = await loadAudit();
  return Response.json({ storage: storageMode(), entries });
}
