import { weeklyTasks, type WeeklyTask } from './data/schedule';
import { memberById } from './data/members';
import { ddayOf, resolveStatus, memberWithStage, type FamilyState } from './state';
import { itemsFor } from './data/checklist';

export interface TodayPick {
  id: string;
  memberId: string;
  tag: string;
  title: string;
  dday: number | null;
  deadlineLabel: string;
  why: string;
  minutes: number | null;
  prep?: string;
  cta: string;
  prompt: string;
  gain?: string;
}


export function toPick(t: WeeklyTask): TodayPick {
  const dday = t.due ? ddayOf(t.due) : null;
  const title = t.title.replace('\n', ' ');
  return {
    id: t.id, memberId: t.memberId, tag: t.tag, title, dday,
    deadlineLabel: dday === null ? 'No deadline' : dday < 0 ? `${t.deadline ?? 'Due'}: ${-dday} days overdue` : dday === 0 ? `${t.deadline ?? 'Due'} today` : `${t.deadline ?? 'Due'}: ${dday} days left`,
    why: t.why ?? '', minutes: t.minutes ?? null, prep: t.prep,
    cta: t.cta ?? 'Handle it', prompt: t.prompt ?? `Go ahead with: ${title}`, gain: t.gain,
  };
}

// Priority rule: nearest deadline first. Tasks without a deadline go last in list order (sort is stable)
export function openTasks(state: FamilyState): TodayPick[] {
  return weeklyTasks
    .filter((t) => resolveStatus(state, memberById(t.memberId)!.stateKey, t.itemId) !== 'done')
    .map(toPick)
    .sort((a, b) => (a.dday ?? Infinity) - (b.dday ?? Infinity));
}

// The one thing to do first today. Skips snoozed ids ( 'Do it later'was pressed today)
export function pickToday(state: FamilyState, snoozed: string[] = []) {
  const tasks = openTasks(state);
  const pick = tasks.find((t) => !snoozed.includes(t.id)) ?? null;
  return { pick, rest: tasks.filter((t) => t.id !== pick?.id), total: tasks.length };
}

// The after-birth guide shows only while the first child has unfinished items in the birth stage
export function birthPending(state: FamilyState) {
  const first = memberWithStage(state, 'first');
  return !!first && first.currentStage === 0 && itemsFor('child', 0).some((it) => resolveStatus(state, first.stateKey, it.id) !== 'done');
}

export const todayKey = () => new Date().toISOString().slice(0, 10);
