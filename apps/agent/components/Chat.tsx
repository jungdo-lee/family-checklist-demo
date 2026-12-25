'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowUp, Baby, Hospital, BookOpen, Check, ChevronDown, ChevronRight, Clock, ExternalLink, Mic, MicOff, Pencil, Square, ThumbsDown, ThumbsUp, RefreshCw, Search, ShieldCheck, UserCheck, X } from 'lucide-react';
import { useAgentStore, type UIMessage } from '@/store/useAgentStore';
import { checkOutcome, editPending, holdPending, resolvePending, retryMessage, sendMessage, stopStreaming } from '@/lib/client';
import { friendlyError } from '@/lib/errors';
import { memberById, members } from '@/lib/data/members';
import { ACCOUNTS } from '@/lib/data/accounts';
import { MEMBER_LABEL } from '@/lib/gateway/identity';
import { TraceRow } from './TracePanel';
import { GuideChips, GuideModal } from './GuidePanel';
import { familyEvents } from '@/lib/data/schedule';
import { fmtMan, ddayOf } from '@/lib/state';
import { birthPending, pickToday, todayKey, type TodayPick } from '@/lib/today';
import type { Ask, Outcome, TraceStep } from '@/lib/agent/events';
import { isEmptyDiff, type StateDiff } from '@/lib/diff';
import { checklistLink } from '@/lib/sync';
import { useProgress, REVIEW_MS } from '@/lib/progress';

function renderText(text: string) {
  const lines = text.split('\n');
  const out: React.ReactNode[] = [];
  let list: { type: 'ol' | 'ul'; items: string[] } | null = null;
  const flush = () => { if (list) { const L = list; out.push(L.type === 'ol' ? <ol key={out.length}>{L.items.map((t, i) => <li key={i}>{inline(t)}</li>)}</ol> : <ul key={out.length}>{L.items.map((t, i) => <li key={i}>{inline(t)}</li>)}</ul>); list = null; } };
  for (const raw of lines) {
    const line = raw.trim();
    const ol = /^\d+[.)]\s+(.*)/.exec(line);
    const ul = /^[-•*]\s+(.*)/.exec(line);
    if (ol) { if (!list || list.type !== 'ol') { flush(); list = { type: 'ol', items: [] }; } list.items.push(ol[1]); continue; }
    if (ul) { if (!list || list.type !== 'ul') { flush(); list = { type: 'ul', items: [] }; } list.items.push(ul[1]); continue; }
    flush();
    if (line) out.push(<p key={out.length}>{inline(line)}</p>);
  }
  flush();
  return out;
}
// Highlights bold text, links, amounts and D-days. Amounts and D-days become chips that are easy to scan
const TOKEN = /(\*\*[^*]+\*\*|https?:\/\/[^\s)]+|D-\d+|\d[\d,]*(?:\.\d+)?\s?KRW)/g;
function inline(t: string) {
  return t.split(TOKEN).map((p, i) => {
    if (i % 2 === 0) return p ? <span key={i}>{p}</span> : null;
    if (p.startsWith('**')) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('http')) return <a key={i} href={p} target="_blank" rel="noreferrer" className="break-all font-semibold text-[#2B5AB5] underline">{p}</a>;
    if (p.startsWith('D-')) return <span key={i} className="rounded-md bg-[#FFF1E8] px-1 py-px text-[12px] font-semibold text-[#B2521A]">{p}</span>;
    return <span key={i} className="whitespace-nowrap rounded-md bg-[#F3F1EC] px-1 py-px font-semibold tabular-nums">{p}</span>;
  });
}

const OUTCOME_LABEL: Record<Outcome['status'], string> = { processing: 'Approved', accepted: 'Received', done: 'Done', failed: 'Failed', unknown: 'Needs checking' };
const OUTCOME_TONE: Record<Outcome['status'], string> = { processing: 'bg-[#EEE] text-[#555]', accepted: 'bg-[#E3EEFC] text-[#2B5AB5]', done: 'bg-[#E2F3E8] text-[#1E7A49]', failed: 'bg-[#FDE4E4] text-[#D03030]', unknown: 'bg-[#FFF1D6] text-[#9A6400]' };

function OutcomeRow({ o }: { o: Outcome }) {
  return (
    <div className="mt-3 text-[13px]">
      <p className="flex items-center gap-2 font-semibold">
        <span className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] ${OUTCOME_TONE[o.status]}`}>{OUTCOME_LABEL[o.status]}</span>
        {o.status === 'processing' && <span className="h-3 w-3 animate-spin rounded-full border-2 border-[#555] border-t-transparent" />}
        <span className={o.status === 'failed' ? 'text-[#D03030]' : 'text-ink'}>{o.label}</span>
      </p>
      {(o.receipt || o.next || o.detail) && (
        <dl className="mt-1.5 space-y-0.5 text-[12px] text-[#555]">
          {o.receipt && <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#999]">Receipt no.</dt><dd>{o.receipt}</dd></div>}
          {o.next && <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#999]">Next step</dt><dd>{o.next}</dd></div>}
          {o.detail && <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#999]">Reason</dt><dd>{o.detail}</dd></div>}
        </dl>
      )}
    </div>
  );
}

// Receipt: shows, line by line, what the approved action really changed in Family Check
function Receipt({ d }: { d: StateDiff }) {
  const rows: React.ReactNode[] = [
    ...d.items.map((it) => (
      <div key={`i${it.title}`} className="flex items-start gap-2">
        <Check size={13} className="mt-0.5 shrink-0 text-[#1E7A49]" />
        <div className="min-w-0 flex-1">
          <p className="keep-all font-semibold">{it.title} <span className="font-normal text-[#999]">- {it.who}</span></p>
          <p className="text-[12px]"><span className="text-[#999] line-through">{it.before}</span> <span className="mx-1 text-[#AAA]">-&gt;</span><span className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${it.done ? 'bg-[#E2F3E8] text-[#1E7A49]' : 'bg-[#E3EEFC] text-[#2B5AB5]'}`}>{it.after}</span></p>
        </div>
      </div>
    )),
    ...d.ledger.map((l) => (
      <div key={`l${l.title}`} className="flex items-start gap-2">
        <Check size={13} className="mt-0.5 shrink-0 text-[#1E7A49]" />
        <p className="keep-all min-w-0 flex-1"><span className="text-[#777]">Transaction</span> {l.title}{l.amount && <b className="ml-1">{l.amount}</b>}</p>
      </div>
    )),
  ];
  if (d.tasks) rows.push(
    <div key="tasks" className="flex items-center gap-2">
      <Check size={13} className="shrink-0 text-[#1E7A49]" />
      <p>Tasks this week <span className="text-[#999] line-through">{d.tasks.before}</span> <span className="mx-1 text-[#AAA]">-&gt;</span><b className="text-accent">{d.tasks.after}</b></p>
    </div>,
  );
  return (
    <div className="mt-3 rounded-xl border border-[#D5EBDD] bg-white p-3 text-[13px]">
      <p className="text-[11px] font-semibold text-[#1E7A49]">Updated in Family Check</p>
      <ul className="mt-2 space-y-2">{rows.map((r, i) => <li key={i} className="anim-rise" style={{ animationDelay: `${150 + i * 220}ms` }}>{r}</li>)}</ul>
      {/* App link: lets the user confirm that the same change also reached the Family Check app (the do-it-yourself screen) */}
      <a href={checklistLink(d.items[0]?.memberId)} target="_blank" rel="noreferrer" className="anim-rise mt-3 flex items-center justify-center gap-1 rounded-lg bg-[#F3F1EC] py-2 text-[12px] font-semibold text-ink" style={{ animationDelay: `${150 + rows.length * 220}ms` }}>See it in the Family Check app <ExternalLink size={12} /></a>
    </div>
  );
}

// Actions that cannot be undone need a long press, to prevent accidental taps
function HoldButton({ label, disabled, onConfirm, ms = 1200 }: { label: string; disabled: boolean; onConfirm: () => void; ms?: number }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = () => { if (disabled || timer.current) return; setHolding(true); timer.current = setTimeout(() => { timer.current = null; setHolding(false); onConfirm(); }, ms); };
  const stop = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; setHolding(false); };
  useEffect(() => stop, []);
  return (
    <button
      type="button" disabled={disabled}
      onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) { e.preventDefault(); start(); } }}
      onKeyUp={(e) => { if (e.key === 'Enter' || e.key === ' ') stop(); }}
      className="relative mt-3 flex w-full touch-none select-none items-center justify-center gap-1 overflow-hidden rounded-xl bg-ink py-3 text-[14px] font-semibold text-white disabled:opacity-40"
    >
      <span className="absolute inset-y-0 left-0 bg-[#D03030]" style={{ width: holding ? '100%' : '0%', transition: holding ? `width ${ms}ms linear` : 'width 150ms ease-out' }} />
      <span className="relative flex items-center gap-1"><Check size={15} /> {holding ? 'Keep holding' : label}</span>
    </button>
  );
}

// Consent is something the parents press themselves. Shows the message sent to their phone; in the demo it can be pressed right here
function ConsentPhone({ p, who, busy, onApprove, onReject }: { p: NonNullable<UIMessage['pending']>; who: string; busy: boolean; onApprove: () => void; onReject: () => void }) {
  const lines = p.summary.lines.filter((l) => l.label !== 'Consent method' && l.label !== 'Target');
  return (
    <div className="mt-3 rounded-2xl bg-[#ECEAE6] p-3">
      <p className="text-[11px] font-semibold text-[#777]">{who}: message sent to their phone (in the demo, press it right here)</p>
      <div className="mx-auto mt-2 max-w-[280px] overflow-hidden rounded-xl bg-white shadow-[0_2px_8px_rgba(0,0,0,0.08)]">
        <p className="bg-accent px-3 py-1.5 text-[11px] font-bold text-white">Family Check notification</p>
        <div className="keep-all space-y-1.5 px-3 py-3 text-[12px] leading-relaxed">
          <p><b>Kim Minjun (your child)</b> asks for consent to act for {who}.</p>
          {lines.map((l) => <p key={l.label}><span className="text-[#888]">{l.label}</span> {l.after}</p>)}
          <p className="text-[#888]">If you agree, Kim Minjun can act for {who} from now on. You can withdraw consent at any time.</p>
        </div>
        <div className="flex gap-2 border-t border-[#EEE] p-2">
          <button disabled={busy} onClick={onReject} className="flex-1 rounded-lg border border-[#DDD] py-2 text-[12px] font-semibold disabled:opacity-40">Decline</button>
          <button disabled={busy} onClick={onApprove} className="flex-1 rounded-lg bg-ink py-2 text-[12px] font-semibold text-white disabled:opacity-40">Agree</button>
        </div>
      </div>
    </div>
  );
}

const memberName = (id: string) => { const mm = memberById(id); return mm ? `${mm.chip} (${mm.name})` : id; };

function PendingCard({ m }: { m: UIMessage }) {
  const p = m.pending!;
  const busy = useAgentStore((s) => s.busy);
  const [editing, setEditing] = useState<'amount' | 'member' | null>(null);
  const [amt, setAmt] = useState('');
  const [err, setErr] = useState('');
  const resolved = m.pendingResolved;
  // Shows actions blocked by missing consent (consent) and consent requests from the agent (request_consent) as the same consent card
  const isConsent = p.kind === 'consent' || p.tool === 'request_consent';
  const who = MEMBER_LABEL[p.memberId ?? '']?.split(' (')[0] ?? 'Family';
  const o = m.pendingOutcome;
  // Actions that cannot be undone (transfer, contribution, cancellation, data connection) add friction with a warning and a long press
  const risky = !isConsent && !p.summary.reversible;
  const tone = isConsent ? 'border-[#F3C9A8] bg-[#FFF6EF]' : risky ? 'border-[#F2C4C4] bg-[#FFF7F7]' : 'border-[#CFE0F7] bg-[#F3F8FF]';

  // Decide later: shown folded on one line; reopen it here or from the waiting list
  if (!resolved && m.held) {
    return (
      <div id={`card-${m.id}`} className={`mt-3 flex scroll-mt-24 items-center gap-2 rounded-2xl border px-4 py-3 ${tone}`}>
        <Clock size={14} className="shrink-0 text-[#777]" />
        <p className="min-w-0 flex-1 truncate text-[13px]"><span className="font-semibold">{p.summary.title}</span> <span className="text-[#777]">- to be decided later</span></p>
        <button onClick={() => holdPending(m.id, false)} className="shrink-0 rounded-lg bg-white px-3 py-1.5 text-[12px] font-semibold">Decide now</button>
      </div>
    );
  }

  const submitAmount = (e: FormEvent) => {
    e.preventDefault();
    const n = Number(amt.replace(/[^0-9]/g, ''));
    const max = p.edit?.amount?.max;
    if (!Number.isInteger(n) || n <= 0) return setErr('Enter a whole number of 1 or more');
    if (max && n > max) return setErr(`The maximum is ${fmtMan(max)}`);
    setErr(''); setEditing(null);
    editPending(m.id, p.toolUseId, { ...p.edits, amount: n });
  };

  return (
    <div id={`card-${m.id}`} className={`mt-3 scroll-mt-24 rounded-2xl border p-4 ${tone}`}>
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-[#555]">
        {isConsent ? <UserCheck size={14} className="text-accent" /> : <ShieldCheck size={14} className="text-[#2B5AB5]" />}
        {isConsent ? `${who}: consent needed` : 'Please check before going ahead'}
        {p.edited && <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] text-[#2B5AB5]">Edited</span>}
      </p>
      <p className="mt-1 text-[16px] font-bold">{p.summary.title}</p>
      <dl className="mt-2 space-y-1 text-[13px]">
        {p.summary.lines.map((l) => (
          <div key={l.label} className="flex gap-2"><dt className="w-20 shrink-0 text-[#777]">{l.label}</dt><dd className="flex-1">{l.before ? <><span className="text-[#999] line-through">{l.before}</span> <span className="mx-1 text-[#AAA]">-&gt;</span></> : null}{l.after}</dd></div>
        ))}
        <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#777]">In the name of</dt><dd>{MEMBER_LABEL[p.summary.onBehalfOf] ?? p.summary.onBehalfOf}</dd></div>
        <div className="flex gap-2"><dt className="w-20 shrink-0 text-[#777]">Undo</dt><dd>{p.summary.undo ?? (p.summary.reversible ? 'Possible at any time' : 'A connection record remains')}</dd></div>
      </dl>

      {resolved === 'approve' && o ? (
        <>
          <OutcomeRow o={o} />
          {(o.status === 'done' || o.status === 'accepted') && !isEmptyDiff(m.pendingDiff) && <Receipt d={m.pendingDiff!} />}
          {o.status === 'unknown' && (
            <button disabled={busy} onClick={() => checkOutcome(m.id, p.toolUseId)} className="mt-2 flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40"><Search size={12} /> Check result</button>
          )}
          {o.status === 'failed' && o.retry === 'execute' && (
            <button disabled={busy} onClick={() => resolvePending(m.id, p.toolUseId, 'approve', p.edits)} className="mt-2 flex items-center gap-1 rounded-lg bg-ink px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40"><RefreshCw size={12} /> Run again</button>
          )}
        </>
      ) : resolved ? (
        <p className={`mt-3 text-[13px] font-semibold ${resolved === 'approve' ? 'text-[#1E7A49]' : 'text-[#999]'}`}>{resolved === 'approve' ? (isConsent ? `${who} gave consent` : 'Checked and approved') : resolved === 'skipped' ? 'Skipped without an answer, so nothing was executed' : 'Request canceled. Nothing was executed'}</p>
      ) : editing === 'amount' ? (
        <form onSubmit={submitAmount} className="mt-3">
          <p className="text-[12px] font-semibold text-[#555]">New amount</p>
          <div className="mt-1.5 flex items-center gap-2">
            <input autoFocus inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="New amount (x 10,000 KRW)" className="w-32 rounded-lg border border-[#DDD] bg-white px-3 py-2 text-[14px] outline-none focus:border-ink" />
            <span className="text-[13px] text-[#555]">x 10,000 KRW</span>
            <button type="submit" disabled={busy} className="rounded-lg bg-ink px-3 py-2 text-[12px] font-semibold text-white disabled:opacity-40">Apply</button>
            <button type="button" onClick={() => { setEditing(null); setErr(''); }} className="rounded-lg border border-[#DDD] bg-white px-3 py-2 text-[12px] font-semibold">Close</button>
          </div>
          {(err || p.edit?.amount?.max) && <p className={`mt-1 text-[11px] ${err ? 'text-[#D03030]' : 'text-[#999]'}`}>{err || `The maximum is ${fmtMan(p.edit!.amount!.max!)}`}</p>}
        </form>
      ) : editing === 'member' && p.edit?.member ? (
        <div className="mt-3">
          <p className="text-[12px] font-semibold text-[#555]">{p.edit.member.label} - choose</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {p.edit.member.options.filter((id) => id !== p.edit!.member!.value).map((id) => (
              <button key={id} disabled={busy} onClick={() => { setEditing(null); editPending(m.id, p.toolUseId, { ...p.edits, member: id }); }} className="rounded-full bg-white px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40">{memberName(id)}</button>
            ))}
            <button onClick={() => setEditing(null)} className="rounded-full border border-[#DDD] px-3 py-1.5 text-[12px] font-semibold">Close</button>
          </div>
        </div>
      ) : (
        <>
          {p.edit && (p.edit.amount || p.edit.member) && (
            <div className="mt-3 flex flex-wrap gap-2">
              {p.edit.amount && <button disabled={busy} onClick={() => { setAmt(p.edit!.amount!.value ? String(p.edit!.amount!.value) : ''); setEditing('amount'); }} className="flex items-center gap-1 rounded-lg border border-[#DDD] bg-white px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40"><Pencil size={12} /> Change amount</button>}
              {p.edit.member && <button disabled={busy} onClick={() => setEditing('member')} className="flex items-center gap-1 rounded-lg border border-[#DDD] bg-white px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40"><Pencil size={12} /> {p.edit.member.label} - change</button>}
            </div>
          )}
          {risky ? (
            <>
              <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-[#FDE4E4] px-3 py-2 text-[12px] font-semibold text-[#B02020]"><AlertTriangle size={14} className="mt-px shrink-0" /><span className="keep-all">This cannot be undone. Please check the details once more.</span></p>
              <HoldButton disabled={busy} label="Hold to go ahead" onConfirm={() => resolvePending(m.id, p.toolUseId, 'approve', p.edits)} />
            </>
          ) : isConsent ? (
            <ConsentPhone p={p} who={who} busy={busy} onApprove={() => resolvePending(m.id, p.toolUseId, 'approve', p.edits)} onReject={() => resolvePending(m.id, p.toolUseId, 'reject')} />
          ) : (
            <button disabled={busy} onClick={() => resolvePending(m.id, p.toolUseId, 'approve', p.edits)} className="mt-3 flex w-full items-center justify-center gap-1 rounded-xl bg-ink py-3 text-[14px] font-semibold text-white disabled:opacity-40">
              <Check size={15} /> Check and go ahead
            </button>
          )}
          <div className="mt-2 flex gap-2">
            <button disabled={busy} onClick={() => holdPending(m.id, true)} className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#DDD] bg-white py-2.5 text-[13px] font-semibold disabled:opacity-40"><Clock size={14} /> Decide later</button>
            <button disabled={busy} onClick={() => resolvePending(m.id, p.toolUseId, 'reject')} className="flex flex-1 items-center justify-center gap-1 rounded-xl border border-[#DDD] bg-white py-2.5 text-[13px] font-semibold text-[#D03030] disabled:opacity-40"><X size={14} /> Cancel request</button>
          </div>
          <p className="mt-2 text-[11px] text-[#999]">If you decide later, the request stays as it is. Reopen it from the waiting list above the input box. Canceling ends it without executing anything.</p>
        </>
      )}
    </div>
  );
}

const PHASE_HUMAN: Record<TraceStep['phase'], string> = { identity: 'Worked out who the request is about', intent: 'Understood the request', consent: 'Checked consent', policy: 'Checked safety rules', tool: 'checked', approval: 'Approval request', response: 'Wrote the answer' };
function humanStep(s: TraceStep) {
  if (s.phase === 'tool') return `${s.source ?? 'Info'} ${s.detail === 'Read' ? 'checked' : 'executed'}`;
  return PHASE_HUMAN[s.phase];
}
function LiveSteps({ steps }: { steps: TraceStep[] }) {
  // Steps with the same human-readable label are grouped into one
  const seen = new Set<string>();
  const items = steps.map(humanStep).filter((t) => (seen.has(t) ? false : (seen.add(t), true)));
  if (items.length === 0) return null;
  return (
    <ul className="mt-2 space-y-1 text-[12px] text-[#777]">
      {items.map((t, i) => (
        <li key={t} className="flex items-center gap-2">
          {i === items.length - 1 ? <span className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" /> : <Check size={12} className="text-[#1E7A49]" />}
          {t}
        </li>
      ))}
    </ul>
  );
}

function Steps({ steps }: { steps: UIMessage['steps'] }) {
  const [open, setOpen] = useState(false);
  if (!steps || steps.length === 0) return null;
  const tools = steps.filter((s) => s.phase === 'tool').length;
  return (
    <div className="mt-3 border-t border-[#F0EEEA] pt-2">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-1 text-[12px] text-[#888]">
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />} How was this decided? <span className="text-[#BBB]">- {tools} checks, {steps.length} steps</span>
      </button>
      {open && <div className="mt-2 space-y-1.5">{steps.map((s) => <TraceRow key={s.id} s={s} dark={false} />)}</div>}
    </div>
  );
}

const chipCls = (primary: boolean) => `rounded-full px-3.5 py-1.5 text-[12px] font-semibold disabled:opacity-40 ${primary ? 'bg-ink text-white' : 'border border-[#DDD] bg-white'}`;

// Shows choices that match the kind of question the agent sent through ask_user
// For a past question, keep the chosen answer on one line so the context is not lost
function AskAnswered({ ask, answer }: { ask: Ask; answer: string }) {
  return (
    <p className="mt-3 flex flex-wrap items-center gap-1.5 text-[12px] text-[#777]">
      {ask.question && <span className="keep-all">{ask.question}</span>}
      <span className="flex min-w-0 max-w-full items-center gap-1 rounded-full bg-[#F0EEEA] px-2.5 py-1 font-semibold text-ink"><Check size={12} className="shrink-0 text-[#1E7A49]" /><span className="truncate">Answer: {answer}</span></span>
    </p>
  );
}

function AskChoices({ ask, showQuestion }: { ask: Ask; showQuestion: boolean }) {
  const busy = useAgentStore((s) => s.busy);
  const [amt, setAmt] = useState('');
  const send = (t: string) => sendMessage(t);
  let body: React.ReactNode = null;
  if (ask.kind === 'confirm') {
    body = <><button disabled={busy} onClick={() => send('Yes, go ahead')} className={chipCls(true)}>Yes, go ahead</button><button disabled={busy} onClick={() => send('No, thanks')} className={chipCls(false)}>No, thanks</button></>;
  } else if (ask.kind === 'choice') {
    body = (ask.options ?? []).map((o, i) => <button key={o} disabled={busy} onClick={() => send(o)} className={chipCls(i === 0)}>{o}</button>);
  } else if (ask.kind === 'member') {
    const ids = ask.memberIds?.length ? ask.memberIds : members.map((mm) => mm.id);
    body = ids.map((id) => <button key={id} disabled={busy} onClick={() => send(memberName(id))} className={chipCls(false)}>{memberName(id)}</button>);
  } else if (ask.kind === 'account') {
    const ids = (ask.memberIds?.length ? ask.memberIds : Object.keys(ACCOUNTS)).filter((id) => ACCOUNTS[id]);
    body = ids.map((id) => { const a = ACCOUNTS[id]; const label = `${a.label} ${a.number}`; return <button key={id} disabled={busy} onClick={() => send(label)} className={chipCls(false)}>{label}</button>; });
  } else if (ask.kind === 'amount') {
    const submit = (e: FormEvent) => { e.preventDefault(); const n = Number(amt.replace(/[^0-9]/g, '')); if (n > 0) { setAmt(''); send(fmtMan(n)); } };
    body = (
      <>
        {(ask.amountPresets ?? []).map((n) => <button key={n} disabled={busy} onClick={() => send(fmtMan(n))} className={chipCls(false)}>{fmtMan(n)}</button>)}
        <form onSubmit={submit} className="flex items-center gap-1.5">
          <input inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="Type it" aria-label="Amount (x 10,000 KRW)" className="w-24 rounded-full border border-[#DDD] bg-white px-3 py-1.5 text-[12px] outline-none focus:border-ink" />
          <span className="text-[12px] text-[#777]">x 10,000 KRW</span>
          <button type="submit" disabled={busy || !amt.trim()} className={chipCls(true)}>Send</button>
        </form>
      </>
    );
  }
  return (
    <div className="mt-3">
      {showQuestion && ask.question && <p className="mb-2 text-[13px] font-semibold">{ask.question}</p>}
      <div className="flex flex-wrap items-center gap-2">{body}</div>
    </div>
  );
}

// Feedback on each answer. Pressing thumbs down also asks for a short comment
function FeedbackBar({ m, question }: { m: UIMessage; question?: string }) {
  const patch = useAgentStore((s) => s.patchMessage);
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const send = (rating: 'up' | 'down', c?: string) => {
    patch(m.id, { feedback: rating });
    fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ rating, question, answer: m.text, comment: c }) }).catch(() => {});
  };
  if (sent || (m.feedback && !asking)) return <p className="mt-2 text-[11px] text-[#AAA]">Thanks for the feedback. It helps improve the demo.</p>;
  if (asking) return (
    <form onSubmit={(e) => { e.preventDefault(); send('down', comment.trim()); setAsking(false); setSent(true); }} className="mt-2 flex items-center gap-1.5">
      <input autoFocus value={comment} onChange={(e) => setComment(e.target.value)} maxLength={300} placeholder="What was missing? (optional)" aria-label="What was missing" className="min-w-0 flex-1 rounded-lg border border-[#DDD] px-2.5 py-1.5 text-[12px] outline-none focus:border-ink" />
      <button type="submit" className="shrink-0 rounded-lg bg-ink px-2.5 py-1.5 text-[12px] font-semibold text-white">Send</button>
    </form>
  );
  return (
    <div className="mt-2 flex items-center gap-1 text-[#AAA]">
      <span className="mr-1 text-[11px]">How was this answer?</span>
      <button type="button" aria-label="Good" onClick={() => { send('up'); setSent(true); }} className="rounded-md p-1 hover:bg-[#F0EEEA] hover:text-ink"><ThumbsUp size={13} /></button>
      <button type="button" aria-label="Not good" onClick={() => setAsking(true)} className="rounded-md p-1 hover:bg-[#F0EEEA] hover:text-ink"><ThumbsDown size={13} /></button>
    </div>
  );
}

function Bubble({ m, last, answer, question }: { m: UIMessage; last: boolean; answer?: string; question?: string }) {
  const busy = useAgentStore((s) => s.busy);
  const operator = useAgentStore((s) => s.view === 'operator');
  if (m.role === 'user') return <div className="flex justify-end"><div className="max-w-[85%] rounded-2xl rounded-br-md bg-ink px-4 py-2.5 text-[14px] text-white">{m.text}</div></div>;
  return (
    <div className="flex items-start gap-2">
      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">F</span>
      <div className="min-w-0 max-w-[92%] flex-1 rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[14px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        {m.streaming && !m.text && (
          <div>
            <span className="flex items-center gap-2 text-[13px] font-semibold text-ink"><span className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-accent" /><span className="keep-all line-clamp-2">{m.note ?? (m.status ? `${m.status}...` : 'Family Check Agent is checking')}</span></span>
            <LiveSteps steps={m.steps ?? []} />
          </div>
        )}
        {m.text && <div className="bubble keep-all leading-relaxed">{renderText(m.text)}</div>}
        {m.streaming && m.text && m.status && <p className="mt-1 text-[12px] text-[#999]">{m.status}...</p>}
        {m.error && (
          <div className="mt-2 rounded-xl bg-[#FDE4E4] px-3 py-2.5 text-[12px] text-[#D03030]">
            <p className="keep-all">{friendlyError(m.error)}</p>
            {operator && <p className="mt-1 break-all font-mono text-[11px] text-[#B05050]">Original: {m.error}</p>}
            {m.retry && <button disabled={busy} onClick={() => retryMessage(m)} className="mt-2 flex items-center gap-1 rounded-lg bg-white px-3 py-1.5 font-semibold text-ink disabled:opacity-40"><RefreshCw size={12} /> {m.retry.resume ? 'Check the result and get the answer' : 'Try again'}</button>}
          </div>
        )}
        {m.stopped && (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[12px] text-[#999]">
            <span>Answer stopped</span>
            {m.retry && <button disabled={busy} onClick={() => retryMessage(m)} className="flex items-center gap-1 rounded-lg bg-[#F0EEEA] px-3 py-1.5 font-semibold text-ink disabled:opacity-40"><RefreshCw size={12} /> {m.retry.resume ? 'Check the result and get the answer' : 'Try again'}</button>}
          </div>
        )}
        {m.pending && <PendingCard m={m} />}
        {m.actions && !m.streaming && (
          <div className="mt-3 flex flex-wrap gap-2">
            {m.actions.map((a) => a.href ? (
              <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-full border border-[#DDD] px-3 py-1.5 text-[12px] font-semibold">{a.label} <ExternalLink size={12} /></a>
            ) : (
              <button key={a.label} disabled={busy} onClick={() => sendMessage(a.prompt!)} className="rounded-full bg-[#F0EEEA] px-3 py-1.5 text-[12px] font-semibold disabled:opacity-40">{a.label}</button>
            ))}
          </div>
        )}
        {last && !m.streaming && !m.pending && !m.error && m.ask && <AskChoices ask={m.ask} showQuestion={!m.text.trim()} />}
        {!last && m.ask && answer && <AskAnswered ask={m.ask} answer={answer} />}
        {!m.streaming && m.text && !m.error && <FeedbackBar m={m} question={question} />}
        {!m.streaming && <Steps steps={m.steps} />}
      </div>
    </div>
  );
}

function TaskRow({ t, busy }: { t: TodayPick; busy: boolean }) {
  return (
    <li className="flex items-center gap-3 rounded-xl bg-[#F7F5F1] px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-[#777]">{t.deadlineLabel} - {t.tag}</p>
        <p className="keep-all text-[13px] font-bold leading-snug">{t.title}</p>
      </div>
      <button disabled={busy} onClick={() => sendMessage(t.prompt)} className="shrink-0 rounded-lg bg-ink px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">{t.cta}</button>
    </li>
  );
}

// 2. Three typical situations: a direct way in, starting from the family's own matters
const BIRTH_PROMPT = 'Our first child was just born. Show me the steps after a birth and start with what I can do now';
const SITUATIONS = [
  { icon: Hospital, label: 'A parent is in the hospital', prompt: 'My father is in the hospital. What should I do?' },
  { icon: RefreshCw, label: 'Insurance renewal is coming up', prompt: 'Check the renewal of my mother\'s medical insurance' },
  { icon: Baby, label: 'We just had a baby', prompt: BIRTH_PROMPT },
];

export function Briefing() {
  const busy = useAgentStore((s) => s.busy);
  const family = useAgentStore((s) => s.family);
  const snoozed = useAgentStore((s) => s.snoozed);
  const snooze = useAgentStore((s) => s.snooze);
  const [showRest, setShowRest] = useState(false);
  const day = todayKey();
  const { pick, rest, total } = pickToday(family, Object.keys(snoozed).filter((id) => snoozed[id] === day));
  const next = [...familyEvents, ...family.events].map((e) => ({ ...e, dday: ddayOf(e.date) })).filter((e) => e.dday >= 0).sort((a, b) => a.dday - b.dday)[0];
  const transcript = useAgentStore((s) => s.transcript);
  const tracked = useProgress();
  const waiting = tracked.some((t) => !t.done);
  // After-birth guide: shown first only while first-stage items remain and it has not been started yet
  const showBirth = birthPending(family) && !transcript.some((m) => m.role === 'user' && m.text.includes('birth'));
  const finished = tracked.filter((t) => t.done);
  const gains = [pick, ...rest].filter((t): t is TodayPick => !!t?.gain);
  return (
    <div id="briefing" className="flex scroll-mt-24 items-start gap-2">
      <span className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-extrabold text-white">F</span>
      <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md bg-white px-4 py-3 text-[14px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
        <p className="keep-all leading-relaxed">
          Hello, Minjun. I looked at how the family is doing today. {total > 0 ? `Tasks to do this week: ${total}.` : 'All tasks for this week are done.'}
          {pick ? <> Start today with: <strong>{pick.title}</strong>.</> : null}
          {!pick && next ? ` The next event is ${next.date} ${next.title} (D-${next.dday}).` : ''}
        </p>
        {gains.length > 0 && (
          <div className="mt-2.5 rounded-xl bg-[#F7F5F1] px-3 py-2.5">
            <p className="text-[11px] font-semibold text-[#777]">What you gain this week</p>
            <ul className="mt-1 space-y-0.5 text-[13px]">
              {gains.map((t) => <li key={t.id} className="keep-all flex gap-1.5"><Check size={13} className="mt-1 shrink-0 text-[#1E7A49]" /><span><b className={/\d/.test(t.gain!) ? 'text-accent' : ''}>{t.gain}</b> <span className="text-[#999]">- {t.tag}</span></span></li>)}
            </ul>
          </div>
        )}
        {tracked.length > 0 && (
          <div className="mt-3 rounded-xl border border-[#D5EBDD] p-3">
            <p className="text-[11px] font-semibold text-[#1E7A49]">{finished.length > 0 ? `Finished since last time: ${finished.length}` : 'Still working on what you asked for'}</p>
            <ul className="mt-2 space-y-2">
              {tracked.map((t) => (
                <li key={t.id}>
                  <button onClick={() => document.getElementById(`card-${t.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })} className="flex w-full items-start gap-2 text-left">
                    <span className={`mt-0.5 shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${t.done ? 'bg-[#E2F3E8] text-[#1E7A49]' : 'bg-[#E3EEFC] text-[#2B5AB5]'}`}>{t.status}</span>
                    <span className="min-w-0 flex-1 text-[13px]">
                      <span className="keep-all font-semibold">{t.title}</span>
                      {(t.detail || t.receipt) && <span className="keep-all block text-[12px] text-[#777]">{[t.detail, t.receipt].filter(Boolean).join(' - ')}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            {waiting && <p className="mt-2 text-[11px] text-[#999]">In this demo, a review finishes {REVIEW_MS / 60000} min after it is received.</p>}
          </div>
        )}
        {pick && (
          <div className="mt-3 rounded-xl border border-[#F3C9A8] bg-[#FFF6EF] p-3.5">
            <p className="text-[11px] font-semibold text-[#B2521A]">One thing for today - {pick.tag}</p>
            <p className="keep-all mt-0.5 text-[15px] font-bold">{pick.title}</p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11px] font-semibold">
              <span className="rounded-md bg-white px-2 py-0.5 text-[#B2521A]">{pick.deadlineLabel}</span>
              {pick.minutes !== null && <span className="rounded-md bg-white px-2 py-0.5 text-[#555]">About {pick.minutes} min</span>}
              {pick.prep && <span className="rounded-md bg-white px-2 py-0.5 text-[#555]">You need: {pick.prep}</span>}
              {pick.gain && <span className="rounded-md bg-white px-2 py-0.5 text-[#1E7A49]">{pick.gain}</span>}
            </div>
            {pick.why && <p className="keep-all mt-2 text-[12px] text-[#555]">{pick.why}</p>}
            <div className="mt-3 flex gap-2">
              <button disabled={busy} onClick={() => sendMessage(pick.prompt)} className="rounded-lg bg-ink px-3.5 py-2 text-[12px] font-semibold text-white disabled:opacity-40">{pick.cta}</button>
              <button disabled={busy} onClick={() => snooze(pick.id, day)} className="rounded-lg border border-[#DDD] bg-white px-3.5 py-2 text-[12px] font-semibold disabled:opacity-40">Do it later</button>
            </div>
            <p className="mt-2 text-[11px] text-[#999]">Picked by nearest deadline. Press Do it later to see the next task for today.</p>
          </div>
        )}
        {rest.length > 0 && (
          <div className="mt-3">
            <button onClick={() => setShowRest((v) => !v)} className="flex items-center gap-1 text-[12px] font-semibold text-[#777]">
              {showRest ? <ChevronDown size={13} /> : <ChevronRight size={13} />} {pick ? `Others: ${rest.length}` : `Tasks this week: ${rest.length}`} {showRest ? '- hide' : '- show'}
            </button>
            {showRest && <ol className="mt-2 space-y-2">{rest.map((t) => <TaskRow key={t.id} t={t} busy={busy} />)}</ol>}
          </div>
        )}
        {showBirth && (
          <div className="mt-3 rounded-xl bg-[#FFF1E8] px-3 py-2.5">
            <p className="keep-all text-[13px]"><span className="font-semibold text-[#B2521A]">Heads-up.</span> The birth registration of your first child is confirmed. Shall we go through the after-birth tasks in order?</p>
            <button disabled={busy} onClick={() => sendMessage(BIRTH_PROMPT)} className="mt-2 rounded-lg bg-accent px-3 py-1.5 text-[12px] font-semibold text-white disabled:opacity-40">Start after-birth tasks</button>
          </div>
        )}
        <div className="mt-3">
          <p className="text-[11px] font-semibold text-[#777]">If this is your situation, start here</p>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {SITUATIONS.map((x) => (
              <button key={x.label} disabled={busy} onClick={() => sendMessage(x.prompt)} className="keep-all rounded-xl border border-[#E2DFD8] bg-white px-2 py-2.5 text-[12px] font-semibold leading-snug hover:border-ink disabled:opacity-40">
                <x.icon size={18} className="mx-auto mb-1 text-accent" aria-hidden />{x.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ChatThread() {
  const transcript = useAgentStore((s) => s.transcript);
  const endRef = useRef<HTMLDivElement>(null);
  // Do not follow while the user scrolls up to read. Wheel or touch upward stops following; reaching the bottom resumes it
  const stuck = useRef(true);
  const count = transcript.length;
  const last = transcript[count - 1];
  const lastKey = last ? `${last.text.length}:${last.steps?.length ?? 0}:${last.pending ? 1 : 0}:${last.streaming ? 1 : 0}:${last.actions?.length ?? 0}:${last.error ? 1 : 0}` : '';
  useEffect(() => {
    const onWheel = (e: WheelEvent) => { if (e.deltaY < 0) stuck.current = false; };
    const onTouch = () => { stuck.current = false; };
    const onScroll = () => { if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 40) stuck.current = true; };
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('wheel', onWheel); window.removeEventListener('touchmove', onTouch); window.removeEventListener('scroll', onScroll); };
  }, []);
  // A new bubble always scrolls to the bottom; streaming changes follow only while already at the bottom
  useEffect(() => { if (count === 0) return; stuck.current = true; endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [count]);
  useEffect(() => { if (stuck.current) endRef.current?.scrollIntoView({ behavior: 'auto', block: 'end' }); }, [lastKey]);
  return (
    <div className="space-y-3">
      <Briefing />
      {/* Suggested questions show only before the chat starts. After that, open them with the guide button in the input box */}
      {count === 0 && <GuideChips />}
      {transcript.map((m, i) => { const nx = transcript[i + 1]; const q = transcript.slice(0, i).reverse().find((x) => x.role === 'user')?.text; return <Bubble key={m.id} m={m} last={i === transcript.length - 1} answer={nx?.role === 'user' ? nx.text : undefined} question={q} />; })}
      {/* Leave room at the bottom so the fixed input box does not cover the content */}
      <div ref={endRef} className="scroll-mb-48" />
    </div>
  );
}

// Above the input box: 'N waiting'. Gathers approval cards buried in the chat and jumps to them
// 4. Everything in progress in one place: waiting for approval, under review or scheduled, and finished (news), on one line above the input box that expands on click
function ActivityTray() {
  const transcript = useAgentStore((s) => s.transcript);
  const tracked = useProgress();
  const [open, setOpen] = useState(false);
  const waiting = transcript.filter((m) => m.pending && !m.pendingResolved);
  const running = tracked.filter((t) => !t.done);
  const done = tracked.filter((t) => t.done);
  const total = waiting.length + running.length + done.length;
  if (total === 0) return null;
  const go = (id: string, unhold = false) => {
    if (unhold) holdPending(id, false);
    setOpen(false);
    requestAnimationFrame(() => document.getElementById(`card-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };
  const parts = [waiting.length && `Waiting ${waiting.length}`, running.length && `In progress ${running.length}`, done.length && `News ${done.length}`].filter(Boolean).join(' - ');
  const tone = waiting.length ? 'bg-[#FFF1E8] text-[#B2521A]' : done.length ? 'bg-[#E2F3E8] text-[#1E7A49]' : 'bg-[#E3EEFC] text-[#2B5AB5]';
  const Row = ({ id, title, tag, tagTone, unhold }: { id: string; title: string; tag: string; tagTone: string; unhold?: boolean }) => (
    <li className="border-b border-[#F3F1ED] last:border-0">
      <button type="button" onClick={() => go(id, unhold)} className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-[13px] hover:bg-[#FAF8F5]">
        <span className={`shrink-0 whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${tagTone}`}>{tag}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{title}</span>
        <ChevronRight size={14} className="shrink-0 text-[#AAA]" />
      </button>
    </li>
  );
  return (
    <div className="mb-2">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`flex max-w-full items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.06)] ${tone}`}>
        <Clock size={13} className="shrink-0" /> <span className="truncate">In progress {total} - {parts}</span> {open ? <ChevronDown size={13} className="shrink-0" /> : <ChevronRight size={13} className="shrink-0" />}
      </button>
      {open && (
        <ul className="mt-2 max-h-[40vh] overflow-y-auto rounded-2xl border border-[#EEE] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.08)]">
          {waiting.map((m) => <Row key={m.id} id={m.id} unhold title={m.pending!.summary.title} tag={`${m.pending!.kind === 'consent' || m.pending!.tool === 'request_consent' ? 'Waiting for consent' : 'Waiting for approval'}${m.held ? ' - on hold' : ''}`} tagTone="bg-[#FFF1E8] text-[#B2521A]" />)}
          {running.map((t) => <Row key={t.id} id={t.id} title={t.title} tag={t.status} tagTone="bg-[#E3EEFC] text-[#2B5AB5]" />)}
          {done.map((t) => <Row key={t.id} id={t.id} title={t.title} tag={t.status} tagTone="bg-[#E2F3E8] text-[#1E7A49]" />)}
        </ul>
      )}
    </div>
  );
}

// Target chips to choose who the chat is about. If the message names someone, the server uses the message first
const TARGETS = [{ id: 'family', label: 'Whole family' }, ...members.map((mm) => ({ id: mm.id, label: mm.chip }))];
function TargetChips() {
  const chip = useAgentStore((s) => s.chip);
  const setChip = useAgentStore((s) => s.setChip);
  return (
    <div className="no-scrollbar mb-2 flex items-center gap-1.5 overflow-x-auto" role="radiogroup" aria-label="Family member">
      <span className="shrink-0 pl-1 pr-0.5 text-[11px] font-semibold text-[#999]">Target</span>
      {TARGETS.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={chip === t.id} onClick={() => setChip(t.id)} className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-semibold ${chip === t.id ? 'bg-ink text-white' : 'border border-[#E2DFD8] bg-white text-[#555]'}`}>{t.label}</button>
      ))}
    </div>
  );
}

// Browser speech recognition (Web Speech API). The mic button is hidden in browsers that do not support it
interface Recognition { lang: string; interimResults: boolean; continuous: boolean; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null; start(): void; stop(): void }
function useSpeech(onText: (t: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const rec = useRef<Recognition | null>(null);
  useEffect(() => {
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    setSupported(!!(w.SpeechRecognition ?? w.webkitSpeechRecognition));
    return () => rec.current?.stop();
  }, []);
  const toggle = () => {
    if (listening) { rec.current?.stop(); return; }
    const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor();
    r.lang = 'en-US'; r.interimResults = true; r.continuous = false;
    r.onresult = (e) => onText(Array.from(e.results).map((x) => x[0].transcript).join(''));
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    r.start();
  };
  return { supported, listening, toggle };
}

export function Composer({ autoFocus = false }: { autoFocus?: boolean }) {
  const [text, setText] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const busy = useAgentStore((s) => s.busy);
  const chip = useAgentStore((s) => s.chip);
  const speech = useSpeech(setText);
  const target = TARGETS.find((t) => t.id === chip);
  const box = useRef<HTMLTextAreaElement>(null);
  // Grows with the content, up to 4 lines
  useEffect(() => { const el = box.current; if (!el) return; el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 112)}px`; }, [text]);
  const submit = (e?: FormEvent) => { e?.preventDefault(); if (!text.trim() || busy) return; const t = text.trim(); setText(''); sendMessage(t); };
  return (
    <div>
      <ActivityTray />
      <TargetChips />
      <form onSubmit={submit} className="flex items-end gap-1.5 rounded-2xl border border-[#E2DFD8] bg-white p-2 shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
        <button type="button" onClick={() => setGuideOpen(true)} aria-label="Sample guide" title="Sample guide" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#777] hover:bg-[#F5F3EF] hover:text-ink"><BookOpen size={18} /></button>
        <textarea ref={box} rows={1} autoFocus={autoFocus} value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) { e.preventDefault(); submit(); } }} aria-label="Message (Shift+Enter for a new line)" placeholder={speech.listening ? 'Listening. Please speak' : target && chip !== 'family' ? `${target.label}: ask a question` : 'Ask anything'} className="min-w-0 flex-1 resize-none bg-transparent px-1 py-2.5 text-[14px] leading-5 outline-none" />
        {speech.supported && (
          <button type="button" onClick={speech.toggle} aria-label={speech.listening ? 'Stop voice input' : 'Speak'} aria-pressed={speech.listening} title="Speak" className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${speech.listening ? 'animate-pulse bg-[#FDE4E4] text-[#D03030]' : 'text-[#777] hover:bg-[#F5F3EF] hover:text-ink'}`}>{speech.listening ? <MicOff size={18} /> : <Mic size={18} />}</button>
        )}
        {busy ? (
          <button type="button" onClick={stopStreaming} aria-label="Stop the answer" title="Stop the answer" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-white"><Square size={14} fill="currentColor" /></button>
        ) : (
          <button type="submit" disabled={!text.trim()} aria-label="Send" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink text-white disabled:opacity-30"><ArrowUp size={18} /></button>
        )}
      </form>
      {guideOpen && <GuideModal onClose={() => setGuideOpen(false)} />}
    </div>
  );
}
