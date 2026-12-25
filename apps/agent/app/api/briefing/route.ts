import { buildBriefing } from '@/lib/mcp/briefing';
import { loadState } from '@/lib/mcp/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  return Response.json(buildBriefing(await loadState()));
}
