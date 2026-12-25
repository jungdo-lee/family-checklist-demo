import { Link } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { TaskCard } from '../components/TaskCard';
import { QuickActionCard } from '../components/QuickActionCard';
import { FAMILY_NAME, memberById, members } from '../data/members';
import { familyEvents, quickActions, weeklyTasks } from '../data/schedule';
import { resolveState } from '../lib/checklist';
import { TODAY, parseMMDD } from '../lib/members';
import { useChecklistStore } from '../store/useChecklistStore';

export function Dashboard() {
  const states = useChecklistStore((s) => s.states);
  const userEvents = useChecklistStore((s) => s.events);
  const upcoming = [...familyEvents, ...userEvents]
    .filter((e) => parseMMDD(e.date) >= TODAY)
    .sort((a, b) => parseMMDD(a.date).getTime() - parseMMDD(b.date).getTime())
    .slice(0, 5);
  const notDone = (memberId: string, itemId: string) => {
    const m = memberById(memberId);
    return m ? resolveState(states, m.stateKey, itemId).status !== 'done' : true;
  };
  const tasks = weeklyTasks.filter((t) => notDone(t.memberId, t.itemId));
  const actions = quickActions.filter((a) => notDone(a.memberId, a.itemId));

  return (
    <>
      <AppHeader active="family">
        <p className="mt-5 text-[12px] text-white/60">
          {FAMILY_NAME} - {members.length + 1} people
        </p>
        <h1 className="keep-all mt-1 text-[22px] font-bold leading-snug">
          {tasks.length > 0 ? (
            <>
              This week, our family has
              <br />
               {tasks.length} things to do
            </>
          ) : (
            <>
              Everything for this week
              <br />
              is done
            </>
          )}
        </h1>
      </AppHeader>

      <main className="space-y-7 px-4 pb-12 pt-6">
        <section>
          <div className="flex items-center justify-between px-1">
            <h2 className="text-[16px] font-bold">Tasks this week</h2>
            <Link to="/checklist" className="text-[12px] text-[#777]">All checklists</Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {tasks.map((t) => <TaskCard key={t.id} task={t} />)}
            {tasks.length === 0 && (
              <div className="rounded-2xl bg-white p-5 text-center text-[13px] text-[#777]">All tasks for this week are done</div>
            )}
          </div>
        </section>

        <section className="rounded-2xl bg-white px-4 pb-2 pt-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold">Upcoming family events</h2>
            <Link to="/calendar" className="text-[12px] text-[#777]">Calendar</Link>
          </div>
          <ul className="mt-2">
            {upcoming.map((e) => (
              <li key={e.date + e.title} className="flex gap-4 border-b border-[#F0F0F0] py-3 text-[13px] last:border-b-0">
                <span className="w-10 shrink-0 font-bold">{e.date}</span>
                <span className="text-[#333]">{e.title}</span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="px-1 text-[16px] font-bold">You can do this right now</h2>
          <div className="mt-3 space-y-2.5">
            {actions.map((a) => <QuickActionCard key={a.id} action={a} />)}
          </div>
        </section>

        <p className="px-2 text-center text-[11px] text-[#AAA]">The content of this service is general information, not tax, legal or insurance advice.</p>
        <p className="pt-2 text-center text-[11px] text-[#999]">This is a demo. The family and all amounts are fictional.</p>
      </main>
    </>
  );
}
