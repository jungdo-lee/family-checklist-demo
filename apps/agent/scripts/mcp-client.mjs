// Test MCP client that plays the external agent. Usage: node scripts/mcp-client.mjs [url]
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
const url = process.argv[2] ?? 'http://localhost:3100/api/mcp';
const client = new Client({ name: 'smoke-external-agent', version: '0.1.0' });
await client.connect(new StreamableHTTPClientTransport(new URL(url)));
const tools = await client.listTools();
console.log(`tools: ${tools.tools.length} ->`, tools.tools.map((t) => t.name).join(', '));
const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); const t = r.content.find((c) => c.type === 'text')?.text ?? ''; try { return JSON.parse(t); } catch { return t; } };
const brief = await call('get_briefing');
console.log('\nget_briefing ->\n' + brief.text);
const weekly = await call('get_weekly_tasks');
console.log('\nget_weekly_tasks ->', (weekly.result ?? []).map((t) => `${t.tag}: ${t.title}`).join(' | '));
const claim = await call('submit_claim', { memberId: 'parents', event: '2026.10 hospital stay', amount: null });
console.log('\nsubmit_claim ->', claim.consentRequired ? `consentRequired token=${claim.consentRequired.token}` : claim.approvalRequired ? 'approvalRequired' : JSON.stringify(claim).slice(0, 200));
if (claim.consentRequired) {
  const after = await call('grant_consent', { token: claim.consentRequired.token });
  console.log('grant_consent ->', after.approvalRequired ? `approvalRequired token=${after.approvalRequired.token} summary=${after.approvalRequired.summary?.title}` : JSON.stringify(after).slice(0, 200));
  if (after.approvalRequired) {
    const done = await call('confirm_action', { token: after.approvalRequired.token });
    console.log('confirm_action ->', JSON.stringify(done.result).slice(0, 220));
  }
}
await client.close();
