import { X } from 'lucide-react';
import { useEffect, type ReactNode } from 'react';

export function Sheet({ title, onClose, children }: { title?: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/45" onClick={onClose} />
      <div className="relative max-h-[88%] w-full max-w-[430px] overflow-y-auto rounded-t-[24px] bg-white px-5 pb-8 pt-3">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#DDD]" />
        <div className="flex items-center justify-between">
          {title && <h2 className="text-[18px] font-bold">{title}</h2>}
          <button onClick={onClose} aria-label="Close" className="-mr-1 ml-auto p-1 text-[#999]">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
