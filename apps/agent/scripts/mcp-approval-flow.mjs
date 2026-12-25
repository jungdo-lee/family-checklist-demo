// Tests the flow external assistant (MCP) -> approval card in the app -> result sent back. Usage: node scripts/mcp-approval-flow.mjs [baseUrl]
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const base = process.argv[2] ?? 'http://localhost:3100';
const client = new Client({ name: 'external-assistant', version: '0.1.0' });
await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/api/mcp`)));
const call = async (name, args = {}) => JSON.parse((await client.callTool({ name, arguments: args })).content[0].text);
const appDecide = async (token, decision) => (await fetch(`${base}/api/pending`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, decision }) })).json();
const openCards = async () => (await (await fetch(`${base}/api/pending`, { cache: 'no-store' })).json()).pending;

await call('reset_demo');
const r1 = await call('submit_claim', { memberId: 'parents', event: '2026.10 hospital stay', amount: null });
console.log('1) assistant -> submit_claim:', r1.consentRequired ? 'consentRequired' : 'approvalRequired', '| approveIn:', r1.approveIn);
console.log('   howToProceed:', r1.howToProceed?.slice(0, 80) + '...');
const cards = await openCards();
console.log('2) approval cards on the app home:', cards.map((c) => `${c.kind}:${c.summary?.title}`).join(', '));
// The user consents in the app while the assistant waits (imitates both happening at once)
const waiting = call('wait_for_approval', { token: r1.consentRequired.token });
await new Promise((r) => setTimeout(r, 1500));
const d1 = await appDecide(r1.consentRequired.token, 'approve');
console.log('3) consent in the app ->', d1.status, '| next:', d1.next?.summary?.title);
const w1 = await waiting;
console.log('4) assistant wait_for_approval ->', w1.status, w1.kind, '| tellUser:', w1.tellUser, '| next token:', !!w1.next?.token);
const cards2 = await openCards();
console.log('5) approval cards on the app home:', cards2.map((c) => `${c.kind}:${c.summary?.title}`).join(', '));
const waiting2 = call('wait_for_approval', { token: w1.next.token });
await new Promise((r) => setTimeout(r, 1500));
const d2 = await appDecide(w1.next.token, 'approve');
console.log('6) approval in the app ->', d2.status, '| claimNo:', d2.result?.claimNo);
const w2 = await waiting2;
console.log('7) assistant wait_for_approval ->', w2.status, '| result.claimNo:', w2.result?.claimNo, '| tellUser:', w2.tellUser);
console.log('8) cards left:', (await openCards()).length);
await client.close();
