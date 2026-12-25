// Usage: node scripts/smoke.mjs "question" [approve|reject]
// Reads the /api/agent SSE, sums up trace, answer and pending, and resumes with the decision if something is pending.
const [,, text, decision = 'approve'] = process.argv;
const base = process.env.BASE ?? 'http://localhost:3100';
const initialState = { states: {}, connected: {}, assets: {}, stageOverride: {}, events: [], consents: { me: { read: true, execute: true }, spouse: { read: true, execute: true }, parents: { read: true, execute: false }, first: { read: true, execute: true } } };

async function call(body) {
  const res = await fetch(`${base}/api/agent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = { text: '', trace: [], pending: null, messages: body.messages, state: body.state, error: null, actions: null };
  const raw = await res.text();
  for (const chunk of raw.split('\n\n')) {
    if (!chunk.startsWith('data: ')) continue;
    const e = JSON.parse(chunk.slice(6));
    if (e.type === 'text') out.text += e.delta;
    else if (e.type === 'text_reset') out.text = '';
    else if (e.type === 'trace') out.trace.push(e.step);
    else if (e.type === 'pending') out.pending = e.pending;
    else if (e.type === 'state') out.state = e.state;
    else if (e.type === 'done') out.messages = e.messages;
    else if (e.type === 'error') out.error = e.message;
    else if (e.type === 'actions') out.actions = e.actions;
  }
  return out;
}

function print(label, r) {
  console.log(`\n=== ${label} ===`);
  for (const s of r.trace) console.log(`  [${s.phase}${s.source ? ':' + s.source : ''}] ${s.status.toUpperCase()} ${s.title}${s.detail ? ' | ' + s.detail : ''}${s.ms !== undefined ? ' (' + s.ms + 'ms)' : ''}`);
  if (r.error) console.log('  ERROR:', r.error);
  console.log('  TEXT:', r.text.replace(/\n/g, ' / '));
  if (r.pending) console.log('  PENDING:', r.pending.kind, r.pending.tool, JSON.stringify(r.pending.summary.lines));
  if (r.actions) console.log('  ACTIONS:', r.actions.map((a) => a.label).join(', '));
}

const t0 = Date.now();
let r = await call({ text, chip: 'family', state: initialState, messages: [] });
print(`Q: ${text}`, r);
let hops = 0;
while (r.pending && hops++ < 3) {
  const next = await call({ chip: 'family', state: r.state, messages: r.messages, resume: { toolUseId: r.pending.toolUseId, decision } });
  print(`RESUME ${decision} (${r.pending.kind})`, next);
  r = next;
}
console.log(`\n(total ${Date.now() - t0}ms)`);
