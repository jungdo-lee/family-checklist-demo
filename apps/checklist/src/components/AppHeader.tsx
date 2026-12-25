import { Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { members } from '../data/members';
import { useNoticeCount } from '../lib/notifications';

export function AppHeader({ active, children }: { active: string; children?: ReactNode }) {
  const count = useNoticeCount();
  const chips = [{ id: 'family', label: 'Whole family', to: '/' }, ...members.map((m) => ({ id: m.id, label: m.chip, to: `/member/${m.id}` }))];
  return (
    <header className="rounded-b-[20px] bg-ink px-5 pb-5 pt-4 text-white">
      <div className="flex items-center justify-between">
        <Link to="/" className="text-[22px] font-extrabold tracking-tight">Family Check</Link>
        <Link to="/notifications" aria-label="Notifications" className="relative p-1">
          <Bell size={20} />
          {count > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold">{count}</span>
          )}
        </Link>
      </div>
      <nav className="no-scrollbar mt-4 flex gap-2 overflow-x-auto">
        {chips.map((c) => (
          <Link
            key={c.id}
            to={c.to}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
              active === c.id ? 'bg-white text-ink' : 'bg-white/15 text-white/90'
            }`}
          >
            {c.label}
          </Link>
        ))}
      </nav>
      {children}
    </header>
  );
}
