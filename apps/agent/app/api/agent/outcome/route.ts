import { getExecution } from '@/lib/agent/run';

export const runtime = 'nodejs';

// Checks whether an action really ran when the connection dropped after approval
export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get('id') ?? '';
  const e = id ? await getExecution(id) : null;
  return Response.json(e ? { found: true, ...e } : { found: false });
}
