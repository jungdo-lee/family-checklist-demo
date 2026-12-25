import { ArrowLeft, Check, Globe, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';

export function ExternalMock({
  siteName,
  siteUrl,
  taskTitle,
  onConnect,
  onBack,
}: {
  siteName: string;
  siteUrl: string;
  taskTitle: string;
  onConnect: () => void;
  onBack: () => void;
}) {
  const steps = ['Authentication', 'Look up information', 'Prepare connection'];
  const [done, setDone] = useState(0);
  useEffect(() => {
    const timers = steps.map((_, i) => window.setTimeout(() => setDone(i + 1), 400 * (i + 1)));
    return () => timers.forEach(window.clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ready = done >= steps.length;
  const host = siteUrl.replace(/^https?:\/\//, '');

  return (
    <div className="fixed inset-0 z-50 flex justify-center bg-black/60">
      <div className="flex h-full w-full max-w-[430px] flex-col bg-white">
        <div className="flex items-center gap-2 border-b border-[#E5E5E5] bg-[#F7F7F7] px-3 py-2.5">
          <button onClick={onBack} aria-label="Back" className="p-1 text-[#555]">
            <ArrowLeft size={20} />
          </button>
          <div className="flex flex-1 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-[12px] text-[#555]">
            <Lock size={12} className="text-[#1E7A49]" />
            <span className="truncate">{host}</span>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1F4FA3] text-white">
              <Globe size={18} />
            </span>
            <span className="text-[18px] font-extrabold text-[#1F4FA3]">{siteName}</span>
          </div>
          <p className="mt-1 text-[11px] text-[#999]">This is a mock screen. It does not connect to {siteName}.</p>

          <div className="mt-6 rounded-2xl border border-[#E5E5E5] p-5">
            <p className="text-[12px] font-semibold text-[#777]">Requested by Family Check</p>
            <p className="keep-all mt-1 text-[17px] font-bold leading-snug">{taskTitle}</p>
            <ul className="mt-5 space-y-3">
              {steps.map((s, i) => (
                <li key={s} className="flex items-center gap-3 text-[14px]">
                  <span className={`flex h-6 w-6 items-center justify-center rounded-full ${i < done ? 'bg-[#DCF3E3] text-[#1E7A49]' : 'bg-[#EEE] text-[#AAA]'}`}>
                    {i < done ? <Check size={14} /> : <span className="h-2 w-2 animate-pulse rounded-full bg-[#BBB]" />}
                  </span>
                  <span className={i < done ? 'text-ink' : 'text-[#999]'}>{s}</span>
                </li>
              ))}
            </ul>
            <div className={`mt-5 rounded-xl px-4 py-3 text-center text-[13px] font-semibold ${ready ? 'bg-[#DCF3E3] text-[#1E7A49]' : 'bg-[#F3F1ED] text-[#999]'}`}>
              {ready ? `${siteName} - connected` : 'Preparing the connection...'}
            </div>
          </div>

          <p className="mt-4 text-center text-[12px] text-[#999]">Press connect to return to Family Check; the item changes to in progress.</p>
        </div>

        <div className="border-t border-[#E5E5E5] px-5 py-4">
          <button
            disabled={!ready}
            onClick={onConnect}
            className="w-full rounded-xl bg-[#1F4FA3] py-3.5 text-[15px] font-bold text-white disabled:opacity-40"
          >
            Connect
          </button>
        </div>
      </div>
    </div>
  );
}
