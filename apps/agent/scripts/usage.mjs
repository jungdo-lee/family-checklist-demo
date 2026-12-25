// Measures token usage per scenario. Usage: node scripts/usage.mjs
const base = process.env.BASE ?? 'http://localhost:3100';
const initialState = { states: {}, connected: {}, assets: {}, stageOverride: {}, events: [], ledger: [], consents: { me: { read: true, execute: true }, spouse: { read: true, execute: true }, parents: { read: true, execute: false }, first: { read: true, execute: true } } };
const Q = ['What does our family need to do this week?', 'What benefits can my parents get this year?', 'How much can I gift to my first child?', 'Transfer 10,000,000 KRW from my spouse\'s account to mine'];
async function call(body) {
  const res = await fetch(`${base}/api/agent`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const out = { usage: null, pending: null, messages: body.messages, state: body.state, text: '' };
  for (const chunk of (await res.text()).split('\n\n')) {
    if (!chunk.startsWith('data: ')) continue;
    const e = JSON.parse(chunk.slice(6));
    if (e.type === 'trace' && e.step.phase === 'response') out.usage = e.step.output;
    if (e.type === 'pending') out.pending = e.pending;
    if (e.type === 'state') out.state = e.state;
    if (e.type === 'done') out.messages = e.messages;
    if (e.type === 'text') out.text += e.delta;
  }
  return out;
}
const rows = [];
for (const q of Q) {
  let r = await call({ text: q, chip: 'family', state: initialState, messages: [] });
  const acc = { calls: 0, input: 0, cacheWrite: 0, cacheRead: 0, output: 0, hops: 1 };
  const add = (u) => { if (!u) return; acc.calls += u.calls; acc.input += u.input; acc.cacheWrite += u.cacheWrite; acc.cacheRead += u.cacheRead; acc.output += u.output; };
  add(r.usage);
  let n = 0;
  while (r.pending && n++ < 3) { r = await call({ chip: 'family', state: r.state, messages: r.messages, resume: { toolUseId: r.pending.toolUseId, decision: 'approve' } }); add(r.usage); acc.hops++; }
  rows.push({ q, ...acc });
}
console.log(JSON.stringify(rows, null, 1));
