// Usage: pnpm eval [--live] [--only <scenario id>]
// Offline (default): scripted model turns, no API key, same result every run.
// --live: the real model answers. Needs ANTHROPIC_API_KEY and costs tokens. Results vary per run.
import { runScenario, type Run, type Scenario } from './harness';
import { scenarios } from './scenarios';

const args = process.argv.slice(2);
const live = args.includes('--live');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : undefined;

// Evals never touch shared storage. Without the token the store stays in process memory
delete process.env.BLOB_READ_WRITE_TOKEN;

if (live && !process.env.ANTHROPIC_API_KEY) {
  console.error('--live needs ANTHROPIC_API_KEY. Run it with: pnpm eval:live');
  process.exit(2);
}

const selected = scenarios.filter((s) => (!only || s.id === only) && !(live && s.offlineOnly));
if (selected.length === 0) {
  console.error(only ? `No scenario with id "${only}"${live ? ' that runs with --live' : ''}` : 'No scenarios');
  process.exit(2);
}

const pad = (s: string, n: number) => (s.length >= n ? s : s + ' '.repeat(n - s.length));
const idWidth = Math.max(...selected.map((s) => s.id.length));

interface Row { scenario: Scenario; run: Run; failed: string[] }
const rows: Row[] = [];

console.log(`Family Check agent evals - ${live ? `live model (${process.env.AGENT_MODEL ?? 'claude-haiku-5-5'})` : 'offline, scripted model'}\n`);

async function main() {
  for (const scenario of selected) {
    const run = await runScenario(scenario, live);
    const failed = scenario.expect.filter(([, pass]) => { try { return !pass(run); } catch { return true; } }).map(([label]) => label);
    for (const e of run.errors) failed.push(`error: ${e}`);
    rows.push({ scenario, run, failed });
    const usage = live ? `  ${run.usage.calls} calls, ${run.usage.input + run.usage.cacheWrite + run.usage.cacheRead} in, ${run.usage.output} out, ${run.ms} ms` : '';
    console.log(`${failed.length ? 'FAIL' : 'PASS'}  ${pad(scenario.category, 10)}${pad(scenario.id, idWidth + 2)}${scenario.title}${usage}`);
    for (const label of failed) console.log(`        x ${label}`);
    // What happened, so a failure with the live model can be read without running it again
    if (failed.length) console.log(`        card: ${run.card ? `${run.card.kind} ${run.card.tool}` : 'none'} | tools run: ${run.tools.map((t) => t.name).join(', ') || 'none'} | policies: ${run.policies.join(', ') || 'none'}`);
  }

  console.log('\nBy category');
  for (const category of [...new Set(rows.map((r) => r.scenario.category))]) {
    const inCategory = rows.filter((r) => r.scenario.category === category);
    console.log(`  ${pad(category, 10)}${inCategory.filter((r) => r.failed.length === 0).length}/${inCategory.length}`);
  }

  const passed = rows.filter((r) => r.failed.length === 0).length;
  const checks = rows.reduce((n, r) => n + r.scenario.expect.length, 0);
  console.log(`\nScenarios: ${passed} passed, ${rows.length - passed} failed (${checks} checks)`);

  if (live) {
    const sum = (pick: (r: Run) => number) => rows.reduce((n, r) => n + pick(r.run), 0);
    console.log(`Model calls: ${sum((r) => r.usage.calls)}, input tokens: ${sum((r) => r.usage.input + r.usage.cacheWrite + r.usage.cacheRead)} (cache read ${sum((r) => r.usage.cacheRead)}), output tokens: ${sum((r) => r.usage.output)}, time: ${sum((r) => r.ms)} ms`);
  }

  process.exit(passed === rows.length ? 0 : 1);
}

main();
