import { AlertCircle, CalendarDays, Clock } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { useNotifications } from '../lib/notifications';

const ICON = {
  week: <Clock size={16} className="text-[#D03030]" />,
  check: <AlertCircle size={16} className="text-[#B2521A]" />,
  event: <CalendarDays size={16} className="text-[#2B5AB5]" />,
};

export function Notifications() {
  const groups = useNotifications();
  return (
    <>
      <AppHeader active="family">
        <h1 className="mt-5 text-[22px] font-bold">Notifications</h1>
        <p className="mt-1 text-[12px] text-white/60">Tasks, items that need review and upcoming events</p>
      </AppHeader>
      <main className="space-y-5 px-4 pb-12 pt-5">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="px-1 text-[14px] font-bold">
              {g.title} <span className="ml-1 text-[#999]">{g.items.length}</span>
            </h2>
            <div className="mt-2 space-y-2">
              {g.items.map((n) => (
                <Link key={n.id} to={n.to} className="flex items-start gap-3 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3F1ED]">{ICON[n.kind]}</span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] text-[#777]">{n.meta}</p>
                    <p className="keep-all mt-0.5 text-[14px] font-bold">{n.title}</p>
                  </div>
                </Link>
              ))}
              {g.items.length === 0 && <p className="rounded-2xl bg-white p-4 text-center text-[13px] text-[#999]">None</p>}
            </div>
          </section>
        ))}
      </main>
    </>
  );
}
