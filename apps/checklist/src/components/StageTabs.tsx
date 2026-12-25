export function StageTabs({
  stages,
  current,
  selected,
  onSelect,
}: {
  stages: string[];
  current: number;
  selected: number;
  onSelect: (i: number) => void;
}) {
  return (
    <div className="mt-4 flex">
      {stages.map((s, i) => {
        const isSel = i === selected;
        return (
          <button
            key={s}
            onClick={() => onSelect(i)}
            className={`relative flex-1 pb-2 text-[12px] ${isSel ? 'font-bold text-white' : 'text-white/55'}`}
          >
            <span className={`absolute inset-x-0.5 top-0 h-[3px] rounded-full ${isSel ? 'bg-accent' : 'bg-white/20'}`} />
            <span className="mt-2 block">
              {s}
              {i === current && !isSel && <span className="ml-0.5 text-accent">•</span>}
            </span>
          </button>
        );
      })}
    </div>
  );
}
