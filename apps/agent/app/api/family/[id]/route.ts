import { CHECKLIST_URL } from '@/lib/config';
import { loadFamily, saveFamily, validFamilyId } from '@/lib/mcp/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// The Family Check app calls this from another origin, so CORS is open only to the allowed origin
const ORIGINS = [new URL(CHECKLIST_URL).origin, 'http://localhost:5173'];
const MAX_BYTES = 200_000;
type Ctx = { params: Promise<{ id: string }> };

function cors(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  return ORIGINS.includes(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, PUT, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' } : {};
}

export async function OPTIONS(req: Request) {
  return new Response(null, { status: 204, headers: cors(req) });
}

export async function GET(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!validFamilyId(id)) return Response.json({ error: 'invalid id' }, { status: 400, headers: cors(req) });
  return Response.json(await loadFamily(id), { headers: { ...cors(req), 'Cache-Control': 'no-store' } });
}

// Overwrites only the fields that were sent. The Family Check app sends checklist fields only; the agent sends the whole state
export async function PUT(req: Request, { params }: Ctx) {
  const { id } = await params;
  if (!validFamilyId(id)) return Response.json({ error: 'invalid id' }, { status: 400, headers: cors(req) });
  const raw = await req.text();
  if (raw.length > MAX_BYTES) return Response.json({ error: 'too large' }, { status: 413, headers: cors(req) });
  let body: { state?: Record<string, unknown> };
  try { body = JSON.parse(raw); } catch { return Response.json({ error: 'invalid json' }, { status: 400, headers: cors(req) }); }
  if (!body.state || typeof body.state !== 'object' || Array.isArray(body.state)) return Response.json({ error: 'state required' }, { status: 400, headers: cors(req) });
  const prev = await loadFamily(id);
  const next = { state: { ...(prev?.state ?? {}), ...body.state }, updatedAt: Date.now() };
  await saveFamily(id, next);
  return Response.json({ updatedAt: next.updatedAt }, { headers: cors(req) });
}
