import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { AppHeader } from '../components/AppHeader';
import { useToast } from '../components/Toast';
import { familyEvents } from '../data/schedule';
import { TODAY, parseMMDD } from '../lib/members';
import { useChecklistStore } from '../store/useChecklistStore';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function Calendar() {
  const [ym, setYm] = useState({ y: TODAY.getFullYear(), m: TODAY.getMonth() });
  const [adding, setAdding] = useState(false);
  const [date, setDate] = useState('');
  const [title, setTitle] = useState('');
  const userEvents = useChecklistStore((s) => s.events);
  const addEvent = useChecklistStore((s) => s.addEvent);
  const removeEvent = useChecklistStore((s) => s.removeEvent);
  const toast = useToast();

  const all = [...familyEvents.map((e, i) => ({ ...e, id: `f${i}`, user: false })), ...userEvents.map((e) => ({ ...e, user: true }))];
  const inMonth = all
    .filter((e) => parseMMDD(e.date).getMonth() === ym.m)
    .sort((a, b) => parseMMDD(a.date).getDate() - parseMMDD(b.date).getDate());
  const days = new Set(inMonth.map((e) => parseMMDD(e.date).getDate()));

  const first = new Date(ym.y, ym.m, 1).getDay();
  const count = new Date(ym.y, ym.m + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const move = (d: number) => setYm(({ y, m }) => ({ y: y + Math.floor((m + d) / 12), m: (m + d + 12) % 12 }));
  const isToday = (d: number) => ym.y === TODAY.getFullYear() && ym.m === TODAY.getMonth() && d === TODAY.getDate();

  const submit = () => {
    if (!date || !title.trim()) return;
    const [, m, d] = date.split('-');
    addEvent(`${m}.${d}`, title.trim());
    setTitle(''); setDate(''); setAdding(false);
    toast('Event added');
  };

  return (
    <>
      <AppHeader active="family">
        <h1 className="mt-5 text-[22px] font-bold">Family calendar</h1>
        <p className="mt-1 text-[12px] text-white/60">Renewals, payment deadlines, family gatherings</p>
      </AppHeader>
      <main className="space-y-4 px-4 pb-12 pt-5">
        <section className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <button onClick={() => move(-1)} aria-label="Previous month" className="p-1"><ChevronLeft size={20} /></button>
            <span className="text-[16px] font-bold">{MONTHS[ym.m]} {ym.y}</span>
            <button onClick={() => move(1)} aria-label="Next month" className="p-1"><ChevronRight size={20} /></button>
          </div>
          <div className="mt-3 grid grid-cols-7 text-center text-[11px] text-[#999]">
            {DOW.map((d) => <span key={d} className="py-1">{d}</span>)}
          </div>
          <div className="grid grid-cols-7 text-center text-[13px]">
            {cells.map((d, i) => (
              <div key={i} className="flex h-10 flex-col items-center justify-center">
                {d && (
                  <>
                    <span className={`flex h-7 w-7 items-center justify-center rounded-full ${isToday(d) ? 'bg-ink font-bold text-white' : ''}`}>{d}</span>
                    <span className={`mt-0.5 h-1 w-1 rounded-full ${days.has(d) ? 'bg-accent' : 'bg-transparent'}`} />
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl bg-white px-4 pb-2 pt-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex items-center justify-between">
            <h2 className="text-[15px] font-bold">Events in {MONTHS[ym.m]}</h2>
            <button onClick={() => setAdding((v) => !v)} className="flex items-center gap-1 text-[12px] font-semibold text-ink">
              <Plus size={14} /> Add an event
            </button>
          </div>
          {adding && (
            <div className="mt-3 space-y-2 rounded-xl bg-[#F3F1ED] p-3">
              <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-lg bg-white px-3 py-2 text-[14px] outline-none" />
              <input value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()} placeholder="e.g. Father's insurance renewal" className="w-full rounded-lg bg-white px-3 py-2 text-[14px] outline-none" />
              <button onClick={submit} disabled={!date || !title.trim()} className="w-full rounded-lg bg-ink py-2.5 text-[13px] font-semibold text-white disabled:opacity-40">Add</button>
            </div>
          )}
          <ul className="mt-2">
            {inMonth.map((e) => (
              <li key={e.id} className="flex items-center gap-4 border-b border-[#F0F0F0] py-3 text-[13px] last:border-b-0">
                <span className="w-10 shrink-0 font-bold">{e.date}</span>
                <span className="flex-1 text-[#333]">{e.title}</span>
                {e.user && (
                  <button onClick={() => removeEvent(e.id)} aria-label="Delete" className="p-1 text-[#BBB]"><Trash2 size={14} /></button>
                )}
              </li>
            ))}
            {inMonth.length === 0 && <li className="py-4 text-center text-[13px] text-[#999]">No events this month</li>}
          </ul>
        </section>
      </main>
    </>
  );
}
