import { familyEvents } from '../data/schedule';
import { ddayOf, type FamilyState } from '../state';
import { guide } from '../guide';
import { birthPending, pickToday } from '../today';

// Builds the same content as the briefing bubble on the agent home, as text an external assistant can show as is
export function buildBriefing(state: FamilyState) {
  const { pick, rest, total } = pickToday(state);
  const tasks = pick ? [pick, ...rest] : rest;
  const upcoming = [...familyEvents, ...state.events].map((e) => ({ ...e, dday: ddayOf(e.date) })).filter((e) => e.dday >= 0).sort((a, b) => a.dday - b.dday);
  const next = upcoming[0];
  const picks = guide.filter((g) => ['G9', 'G11', 'G14'].includes(g.id)).map((g) => g.question);
  const lines: string[] = [];
  lines.push(`Hello, Minjun. I looked at how the family is doing today. ${total > 0 ? `Tasks to do this week: ${total}.` : 'All tasks for this week are done.'}${pick ? ` Start today with: ${pick.title}.` : ''}${next ? ` The next event is ${next.date} ${next.title} (D-${next.dday}).` : ''}`);
  if (pick) {
    lines.push('');
    lines.push(`One thing for today: ${pick.title} (${[pick.deadlineLabel, pick.minutes !== null ? `about ${pick.minutes} min` : null, pick.prep ? `you need ${pick.prep}` : null].filter(Boolean).join(' - ')})`);
    if (pick.why) lines.push(`Why: ${pick.why}`);
    lines.push(`-> "${pick.prompt}"`);
  }
  if (tasks.length) {
    lines.push('');
    lines.push('To do this week (nearest deadline first)');
    tasks.forEach((t, i) => lines.push(`${i + 1}. [${t.deadlineLabel} - ${t.tag}] ${t.title} -> "${t.prompt}"`));
  }
  if (birthPending(state)) {
    lines.push('');
    lines.push('Heads-up. The birth registration of your first child is confirmed. Shall we go through the after-birth tasks in order? -> "Start the after-birth tasks"');
  }
  lines.push('');
  lines.push(`Try asking: ${picks.map((q) => `"${q}"`).join(' / ')}`);
  return { text: lines.join('\n'), today: pick, tasks: tasks.map((t) => ({ id: t.id, memberId: t.memberId, dday: t.dday, deadlineLabel: t.deadlineLabel, tag: t.tag, title: t.title, why: t.why, minutes: t.minutes, prep: t.prep ?? null, prompt: t.prompt })), nextEvent: next ?? null, suggestions: picks };
}
