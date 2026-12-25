'use client';
import { useEffect, useState } from 'react';
import { Info, X } from 'lucide-react';

const KEY = 'familycheck.agent.notice.v1';

export function DemoNotice({ width }: { width: string }) {
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    try { setHidden(localStorage.getItem(KEY) === '1'); } catch { setHidden(false); }
  }, []);
  if (hidden) return null;
  const close = () => { setHidden(true); try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ } };
  return (
    <div className="border-b border-[#E6E2DA] bg-[#FBF7F0]">
      <div className={`mx-auto flex items-start gap-2 px-5 py-2.5 text-[12px] text-[#6B5E4A] ${width}`}>
        <Info size={14} className="mt-0.5 shrink-0 text-accent" />
        <p className="keep-all flex-1 leading-relaxed">
          <b className="text-ink">Family Check Agent</b> is an AI assistant that connects to Family Check (checklist, insurance, accounts, tax) and looks things up or acts for you. This is a demo, so all data and results are mocks.
        </p>
        <button onClick={close} aria-label="Close" className="shrink-0 p-0.5 text-[#A89C8A] hover:text-ink"><X size={14} /></button>
      </div>
    </div>
  );
}
