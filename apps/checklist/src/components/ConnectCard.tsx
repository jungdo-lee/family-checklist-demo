export function ConnectCard({
  todoCount,
  label,
  connectedAt,
  onConnect,
}: {
  todoCount: number;
  label: string;
  connectedAt?: string;
  onConnect: () => void;
}) {
  const when = connectedAt ? new Date(connectedAt) : null;
  return (
    <div className="flex items-center justify-between rounded-2xl bg-[#ECEAE5] px-5 py-4">
      <div>
        <p className="text-[12px] text-[#777]">
          {when ? `Last checked ${when.getMonth() + 1}.${when.getDate()} - not checked: ${todoCount}` : `Auto-check unchecked items: ${todoCount}`}
        </p>
        <p className="mt-0.5 text-[15px] font-bold">{when ? 'Connected - check again' : label}</p>
      </div>
      <button onClick={onConnect} className="rounded-xl bg-ink px-4 py-2.5 text-[13px] font-semibold text-white">
        {when ? 'Check' : 'Connect'}
      </button>
    </div>
  );
}
