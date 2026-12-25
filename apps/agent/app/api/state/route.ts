import { loadState } from '@/lib/mcp/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(await loadState());
}
