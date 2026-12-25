import { itemsFor } from '../data/checklist';
import { familyEvents, weeklyTasks } from '../data/schedule';
import { resolveState } from './checklist';
import { TODAY, parseMMDD, useMembers } from './members';
import { useChecklistStore } from '../store/useChecklistStore';
import { STAGES } from '../data/types';

export interface Notice {
  id: string;
  kind: 'week' | 'check' | 'event';
  meta: string;
  title: string;
  to: string;
}

export function useNotifications(): { title: string; items: Notice[] }[] {
  const states = useChecklistStore((s) => s.states);
  const userEvents = useChecklistStore((s) => s.events);
  const members = useMembers();
  const byId = (id: string) => members.find((m) => m.id === id)!;

  const week: Notice[] = weeklyTasks
    .filter((t) => resolveState(states, byId(t.memberId).stateKey, t.itemId).status !== 'done')
    .map((t) => ({ id: t.id, kind: 'week', meta: [t.dday, t.tag].filter(Boolean).join(' - '), title: t.title.replace('\n', ' '), to: `/member/${t.memberId}?item=${t.itemId}` }));

  const check: Notice[] = [];
  for (const m of members) {
    if (m.id === 'spouse') continue; // The couple checklist is shared with 'Me'
    for (const it of itemsFor(m.profile, m.currentStage)) {
      if (resolveState(states, m.stateKey, it.id).status === 'needs_check') {
        check.push({ id: `${m.id}-${it.id}`, kind: 'check', meta: `${m.chip} - ${STAGES[m.profile][m.currentStage]} - ${it.category}`, title: it.title, to: `/member/${m.id}?item=${it.id}` });
      }
    }
  }

  const horizon = new Date(TODAY);
  horizon.setDate(horizon.getDate() + 30);
  const events: Notice[] = [...familyEvents.map((e, i) => ({ ...e, id: `f${i}` })), ...userEvents]
    .filter((e) => {
      const d = parseMMDD(e.date);
      return d >= TODAY && d <= horizon;
    })
    .sort((a, b) => parseMMDD(a.date).getTime() - parseMMDD(b.date).getTime())
    .map((e) => {
      const days = Math.round((parseMMDD(e.date).getTime() - TODAY.getTime()) / 86400000);
      return { id: e.id, kind: 'event' as const, meta: `${e.date} - ${days === 0 ? 'today' : `D-${days}`}`, title: e.title, to: '/calendar' };
    });

  return [
    { title: 'Tasks this week', items: week },
    { title: 'Needs review', items: check },
    { title: 'Family events in the next 30 days', items: events },
  ];
}

export function useNoticeCount() {
  const groups = useNotifications();
  return groups[0].items.length + groups[1].items.length;
}
