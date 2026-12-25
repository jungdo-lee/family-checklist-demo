import { allItems, itemById, itemsFor } from '../data/checklist';
import { insights } from '../data/insights';
import { linkFor } from '../data/links';
import { memberById, members } from '../data/members';
import { playbookByEvent, playbooks } from '../data/playbooks';
import { familyEvents, quickActions, weeklyTasks } from '../data/schedule';
import { PARENT_HEALTH, STAGE_DESC } from '../data/stages';
import { CATEGORY_ORDER, STAGES, STATUS_LABEL, type Category, type Status } from '../data/types';
import { EMPTY_ASSETS, GIFT_LIMIT, PROFILE_MEMBER, TODAY, allMembers, ddayOf, fmtMan, memberWithStage, parseMMDD, resolveStatus, type FamilyState } from '../state';
import type { ApprovalSummary } from '../agent/events';
import { ACCOUNTS, DEFAULT_BALANCES, INSURANCE_OPTIONS, ISA_MATURITY, PENSION_ACCOUNT, PREMIUM_BY_PLAN, fmtWon, receiptNo } from '../data/accounts';
import type { LedgerEntry } from '../state';
import { CHECKLIST_URL } from '../config';

export type ToolKind = 'read' | 'write' | 'approve';

export interface ToolOutcome { result: unknown; state?: FamilyState; warning?: string }

export interface ToolDef {
  name: string;
  description: string;
  input_schema: Record<string, unknown>;
  kind: ToolKind;
  source: string;
  run: (input: Record<string, unknown>, state: FamilyState) => ToolOutcome;
  target?: (input: Record<string, unknown>) => string | undefined;
  approval?: (input: Record<string, unknown>, state: FamilyState) => ApprovalSummary;
  // Inputs that can be edited on the approval card. amountKey is in units of 10,000 KRW
  edit?: { amountKey?: string; amountMax?: number; memberKey?: string; members?: string[]; memberLabel?: string };
}

const MEMBER_ENUM = ['me', 'spouse', 'parents', 'first'];
const STATUS_ENUM: Status[] = ['todo', 'in_progress', 'needs_check', 'planned', 'done'];

const schema = (props: Record<string, unknown>, required: string[]) => ({ type: 'object', properties: props, required, additionalProperties: false });
const nullable = (t: string, extra: Record<string, unknown> = {}) => {
  if (Array.isArray(extra.enum)) {
    const { enum: values, description, ...rest } = extra as { enum: unknown[]; description?: string };
    return { anyOf: [{ type: t, enum: values.filter((v) => v !== null) }, { type: 'null' }], description, ...rest };
  }
  return { type: [t, 'null'], ...extra };
};
const str = (desc: string) => ({ type: 'string', description: desc });
const memberProp = (desc = 'Target family member id') => ({ type: 'string', enum: MEMBER_ENUM, description: desc });

function memberOf(itemProfile: string) {
  return PROFILE_MEMBER[itemProfile];
}

function itemView(state: FamilyState, itemId: string) {
  const item = itemById(itemId);
  if (!item) return null;
  const memberId = memberOf(item.profile);
  const member = memberWithStage(state, memberId)!;
  const status = resolveStatus(state, member.stateKey, itemId);
  const site = linkFor(item);
  return {
    itemId: item.id,
    memberId,
    memberLabel: member.chip,
    stage: STAGES[item.profile][item.stageIndex],
    isCurrentStage: item.stageIndex === member.currentStage,
    category: item.category,
    title: item.title,
    description: item.description,
    status,
    statusLabel: STATUS_LABEL[status],
    memo: state.states[member.stateKey]?.[itemId]?.memo ?? '',
    externalSite: site.name,
    checklistUrl: `${CHECKLIST_URL}/member/${memberId}?item=${item.id}`,
    enrollOptions: item.category === 'Insurance' && status !== 'done' && /enroll/i.test(item.title) ? INSURANCE_OPTIONS : undefined,
  };
}

const balances = (state: FamilyState) => ({ ...DEFAULT_BALANCES, ...(state.balances ?? {}) });
const EXTRA_AUTH_LIMIT = 3000;
const extraAuthLine = (amount: number) => (amount > EXTRA_AUTH_LIMIT ? [{ label: 'Extra authentication', after: `${fmtMan(EXTRA_AUTH_LIMIT)} exceeded - your PIN (mock)` }] : []);
function ledgerPush(state: FamilyState, e: Omit<LedgerEntry, 'id' | 'at'>): FamilyState {
  return { ...state, ledger: [...(state.ledger ?? []), { id: `l${Date.now()}${(state.ledger ?? []).length}`, at: new Date().toISOString(), ...e }] };
}
const now = () => new Date().toLocaleString('en-US', { hour12: false });
function resolvePremium(i: Record<string, unknown>): number | null {
  if (typeof i.monthlyPremium === 'number' && i.monthlyPremium > 0) return i.monthlyPremium;
  const m = /plan\s*([AB])\b/i.exec(String(i.product));
  return m ? PREMIUM_BY_PLAN[m[1].toUpperCase()] : null;
}

function setStatus(state: FamilyState, stateKey: string, itemId: string, status: Status, memo?: string): FamilyState {
  const prev = state.states[stateKey]?.[itemId];
  return { ...state, states: { ...state.states, [stateKey]: { ...state.states[stateKey], [itemId]: { status, memo: memo ?? prev?.memo } } } };
}

export const tools: ToolDef[] = [
  {
    name: 'get_family_members',
    description: 'Lists the family members with their profile (parent/couple/child), current life stage and consent status.',
    input_schema: schema({}, []),
    kind: 'read', source: 'Identity',
    run: (_i, state) => ({ result: allMembers(state).map((m) => ({ id: m.id, chip: m.chip, name: m.name, ageLabel: m.ageLabel, profile: m.profile, currentStage: STAGES[m.profile][m.currentStage], consent: state.consents[m.id] })) }),
  },
  {
    name: 'get_consent',
    description: 'Looks up whether a family member has given consent to read and to act on their behalf.',
    input_schema: schema({ memberId: memberProp() }, ['memberId']),
    kind: 'read', source: 'Consent',
    run: (i, state) => ({ result: { memberId: i.memberId, ...(state.consents[i.memberId as string] ?? { read: false, execute: false }) } }),
  },
  {
    name: 'request_consent',
    description: 'Asks a family member for consent to act on their behalf. Use before acting for the parents when there is no consent.',
    input_schema: schema({ memberId: memberProp(), reason: str('One sentence on why consent is needed') }, ['memberId', 'reason']),
    kind: 'approve', source: 'Consent',
    target: (i) => i.memberId as string,
    approval: (i) => ({ title: 'Request consent to act', lines: [{ label: 'Target', after: memberById(i.memberId as string)?.name ?? '' }, { label: 'Reason', after: String(i.reason) }], reversible: true, undo: 'Consent can be withdrawn at any time', onBehalfOf: i.memberId as string, source: 'Consent' }),
    run: (i, state) => ({ result: { granted: true, memberId: i.memberId }, state: { ...state, consents: { ...state.consents, [i.memberId as string]: { read: true, execute: true } } } }),
  },
  {
    name: 'get_weekly_tasks',
    description: 'Lists what the family needs to do this week (D-day, member, linked checklist item, current status).',
    input_schema: schema({}, []),
    kind: 'read', source: 'Checklist and events',
    run: (_i, state) => ({ result: weeklyTasks.map((t) => { const v = itemView(state, t.itemId); return { taskId: t.id, memberId: t.memberId, dday: t.due ? `D-${ddayOf(t.due)}` : null, due: t.due ?? null, tag: t.tag, title: t.title.replace('\n', ' '), description: t.description ?? null, cta: t.cta ?? null, itemId: t.itemId, itemTitle: v?.title, status: v?.statusLabel, done: v?.status === 'done' }; }).filter((t) => !t.done) }),
  },
  {
    name: 'get_family_events',
    description: 'Lists upcoming family events (renewals, payment deadlines, family gatherings) with their D-day. The reference date is 2026-10-08.',
    input_schema: schema({ withinDays: nullable('integer', { description: 'Only events within this many days. null means all' }) }, ['withinDays']),
    kind: 'read', source: 'Family calendar',
    run: (i, state) => {
      const all = [...familyEvents.map((e, idx) => ({ id: `f${idx}`, ...e })), ...state.events];
      const within = typeof i.withinDays === 'number' ? i.withinDays : null;
      return { result: all.map((e) => ({ ...e, dday: ddayOf(e.date) })).filter((e) => e.dday >= 0 && (within === null || e.dday <= within)).sort((a, b) => a.dday - b.dday) };
    },
  },
  {
    name: 'add_event',
    description: 'Adds an event to the family calendar. Applied at once and can be undone.',
    input_schema: schema({ date: str('MM.DD format, e.g. 11.20'), title: str('Event title') }, ['date', 'title']),
    kind: 'write', source: 'Family calendar',
    run: (i, state) => {
      const date = String(i.date).replace(/^(\d{4})-(\d{2})-(\d{2})$/, '$2.$3');
      const ev = { id: `u${Date.now()}`, date, title: String(i.title) };
      return { result: { added: ev, dday: ddayOf(date) }, state: { ...state, events: [...state.events, ev] } };
    },
  },
  {
    name: 'get_quick_actions',
    description: '"You can do this right now" suggestion cards (with scores).',
    input_schema: schema({}, []),
    kind: 'read', source: 'Suggestions',
    run: (_i, state) => ({ result: quickActions.map((a) => { const v = itemView(state, a.itemId); return { id: a.id, memberId: a.memberId, label: a.label, title: a.title.replace('\n', ' '), description: a.description, rx: a.rxLabel ?? null, points: a.points ?? null, itemId: a.itemId, status: v?.statusLabel }; }).filter((a) => a.status !== 'Done') }),
  },
  {
    name: 'get_insight',
    description: 'Lists the insight cards of each member (missed refunds, remaining tax savings, first gift and so on).',
    input_schema: schema({ memberId: memberProp() }, ['memberId']),
    kind: 'read', source: 'Insights',
    run: (i) => { const ins = insights[i.memberId as string]; return { result: ins ? { pill: ins.pill, title: ins.title.replace('\n', ' '), body: ins.body, cta: ins.cta ?? null, actions: ins.actions ?? null } : null }; },
  },
  {
    name: 'get_checklist',
    description: 'Looks up the life-stage checklist of a member. Leave stage empty for the current stage. Can be filtered by category and status.',
    input_schema: schema({
      memberId: memberProp(),
      stage: nullable('string', { description: 'Stage name (e.g. Healthy aging, Health care, Raising children, Ages 0-6). null means the current stage' }),
      category: nullable('string', { enum: [...CATEGORY_ORDER, null], description: 'Category filter' }),
      status: nullable('string', { enum: [...STATUS_ENUM, null], description: 'Status filter' }),
    }, ['memberId', 'stage', 'category', 'status']),
    kind: 'read', source: 'Checklist',
    run: (i, state) => {
      const m = memberWithStage(state, i.memberId as string);
      if (!m) return { result: { error: 'unknown member' } };
      const stages = STAGES[m.profile];
      const idx = typeof i.stage === 'string' && i.stage ? stages.findIndex((s) => s.toLowerCase().includes(String(i.stage).trim().toLowerCase())) : m.currentStage;
      const stageIndex = idx >= 0 ? idx : m.currentStage;
      const items = itemsFor(m.profile, stageIndex).map((it) => itemView(state, it.id)!)
        .filter((v) => (!i.category || v.category === i.category) && (!i.status || v.status === i.status));
      return { result: { memberId: m.id, stage: stages[stageIndex], isCurrentStage: stageIndex === m.currentStage, total: items.length, items: items.map(({ itemId, category, title, description, status, statusLabel }) => ({ itemId, category, title, description, status, statusLabel })) } };
    },
  },
  {
    name: 'search_checklist',
    description: 'Searches the whole checklist (parents, couple, child) by keyword.',
    input_schema: schema({ query: str('Search keywords in English, separated by spaces'), memberId: nullable('string', { enum: [...MEMBER_ENUM, null], description: 'Limit to one member' }) }, ['query', 'memberId']),
    kind: 'read', source: 'Checklist',
    run: (i, state) => {
      const words = String(i.query).toLowerCase().split(/\s+/).filter(Boolean);
      const scored = allItems.map((it) => {
        const hay = `${it.title} ${it.description}`.toLowerCase();
        const score = words.reduce((s, w) => s + (hay.includes(w) ? w.length : 0), 0);
        return { it, score };
      }).filter((x) => x.score > 0 && (!i.memberId || memberOf(x.it.profile) === i.memberId || (i.memberId === 'spouse' && x.it.profile === 'couple')))
        .sort((a, b) => b.score - a.score).slice(0, 8);
      return { result: scored.map((x) => { const v = itemView(state, x.it.id)!; return { itemId: v.itemId, memberId: v.memberId, stage: v.stage, isCurrentStage: v.isCurrentStage, category: v.category, title: v.title, description: v.description, status: v.status, statusLabel: v.statusLabel }; }) };
    },
  },
  {
    name: 'get_item',
    description: 'Looks up one checklist item in detail (description, status, memo, institution, checklist link).',
    input_schema: schema({ itemId: str('Item id, e.g. couple-4-retire-01') }, ['itemId']),
    kind: 'read', source: 'Checklist',
    run: (i, state) => ({ result: itemView(state, String(i.itemId)) ?? { error: 'not found' } }),
  },
  {
    name: 'update_item_status',
    description: 'Changes the status of a checklist item (Not checked todo / In progress in_progress / Needs review needs_check / Planned planned / Done done). Applied at once and can be undone.',
    input_schema: schema({ itemId: str('Item id'), status: { type: 'string', enum: STATUS_ENUM }, memo: nullable('string', { description: 'Memo' }) }, ['itemId', 'status', 'memo']),
    kind: 'write', source: 'Checklist',
    target: (i) => { const it = itemById(String(i.itemId)); return it ? memberOf(it.profile) : undefined; },
    run: (i, state) => {
      const item = itemById(String(i.itemId));
      if (!item) return { result: { error: 'not found' } };
      const m = memberById(memberOf(item.profile))!;
      const before = resolveStatus(state, m.stateKey, item.id);
      const next = setStatus(state, m.stateKey, item.id, i.status as Status, typeof i.memo === 'string' ? i.memo : undefined);
      return { result: { itemId: item.id, title: item.title, before: STATUS_LABEL[before], after: STATUS_LABEL[i.status as Status] }, state: next };
    },
  },
  {
    name: 'get_stage',
    description: 'Lists the life stages of a member with the current stage and a description of each.',
    input_schema: schema({ memberId: memberProp() }, ['memberId']),
    kind: 'read', source: 'Profile',
    run: (i, state) => { const m = memberWithStage(state, i.memberId as string); if (!m) return { result: { error: 'unknown member' } }; return { result: { memberId: m.id, current: STAGES[m.profile][m.currentStage], stages: STAGES[m.profile].map((s, idx) => ({ name: s, description: STAGE_DESC[m.profile][idx], isCurrent: idx === m.currentStage })), healthShortcuts: m.profile === 'parent' ? PARENT_HEALTH.map((h) => ({ label: h.label, stage: STAGES.parent[h.stage] })) : null } }; },
  },
  {
    name: 'set_stage',
    description: 'Changes the current life stage of a member. Needs approval.',
    input_schema: schema({ memberId: memberProp(), stage: str('Name of the new stage') }, ['memberId', 'stage']),
    kind: 'approve', source: 'Profile',
    target: (i) => i.memberId as string,
    approval: (i, state) => { const m = memberWithStage(state, i.memberId as string)!; return { title: 'Change life stage', lines: [{ label: 'Target', after: m.name }, { label: ' steps', before: STAGES[m.profile][m.currentStage], after: String(i.stage) }], reversible: true, undo: 'Can be undone at any time', onBehalfOf: m.id, source: 'Profile' }; },
    run: (i, state) => {
      const m = memberWithStage(state, i.memberId as string);
      if (!m) return { result: { error: 'unknown member' } };
      const idx = STAGES[m.profile].findIndex((s) => s.toLowerCase().includes(String(i.stage).trim().toLowerCase()));
      if (idx < 0) return { result: { error: `unknown stage. options: ${STAGES[m.profile].join(', ')}` } };
      const count = itemsFor(m.profile, idx).length;
      return { result: { memberId: m.id, before: STAGES[m.profile][m.currentStage], after: STAGES[m.profile][idx], itemsInNewStage: count }, state: { ...state, stageOverride: { ...state.stageOverride, [m.id]: idx } } };
    },
  },
  {
    name: 'get_child_assets',
    description: 'Looks up the assets of a child (checking, stocks, reported gifts) and what is left of the gift deduction limit (20,000,000 KRW over 10 years for a minor). Amounts are in units of 10,000 KRW.',
    input_schema: schema({ memberId: memberProp('Child id (first)') }, ['memberId']),
    kind: 'read', source: 'Assets',
    run: (i, state) => { const a = state.assets[i.memberId as string] ?? EMPTY_ASSETS; return { result: { memberId: i.memberId, bank: a.bank, stock: a.stock, total: a.bank + a.stock, giftReported: a.gift, giftLimit: GIFT_LIMIT, giftRemaining: Math.max(0, GIFT_LIMIT - a.gift), overLimit: Math.max(0, a.gift - GIFT_LIMIT), display: { total: fmtMan(a.bank + a.stock), giftReported: fmtMan(a.gift), giftRemaining: fmtMan(Math.max(0, GIFT_LIMIT - a.gift)) } } }; },
  },
  {
    name: 'set_child_assets',
    description: 'Sets the asset amounts of a child (units of 10,000 KRW, absolute values). Needs approval. Use null for what should not change.',
    input_schema: schema({ memberId: memberProp('Child id (first)'), bank: nullable('integer'), stock: nullable('integer'), gift: nullable('integer') }, ['memberId', 'bank', 'stock', 'gift']),
    kind: 'approve', source: 'Assets',
    target: (i) => i.memberId as string,
    approval: (i, state) => { const a = state.assets[i.memberId as string] ?? EMPTY_ASSETS; const lines = (['bank', 'stock', 'gift'] as const).filter((k) => typeof i[k] === 'number').map((k) => ({ label: { bank: 'Checking account', stock: 'Stock account', gift: 'Reported gifts' }[k], before: fmtMan(a[k]), after: fmtMan(i[k] as number) })); return { title: 'Change child assets', lines, reversible: true, undo: 'Can be undone at any time', onBehalfOf: i.memberId as string, source: 'Assets' }; },
    run: (i, state) => {
      const prev = state.assets[i.memberId as string] ?? EMPTY_ASSETS;
      const next = { bank: typeof i.bank === 'number' ? i.bank : prev.bank, stock: typeof i.stock === 'number' ? i.stock : prev.stock, gift: typeof i.gift === 'number' ? i.gift : prev.gift };
      const warning = next.gift > GIFT_LIMIT ? `The reported gifts exceed the deduction limit of ${fmtMan(GIFT_LIMIT)} by ${fmtMan(next.gift - GIFT_LIMIT)} in total. The excess needs a gift tax return.` : undefined;
      return { result: { memberId: i.memberId, before: prev, after: next, total: fmtMan(next.bank + next.stock), giftRemaining: fmtMan(Math.max(0, GIFT_LIMIT - next.gift)), warning: warning ?? null }, state: { ...state, assets: { ...state.assets, [i.memberId as string]: next } }, warning };
    },
  },
  {
    name: 'request_connect',
    description: 'Connects financial and public information of a member from institutions and checks the unchecked items of the current stage automatically (simulation). Needs approval.',
    input_schema: schema({ memberId: memberProp(), sources: { type: 'array', items: { type: 'string' }, description: 'Names of the institutions to connect' } }, ['memberId', 'sources']),
    kind: 'approve', source: 'Connect information',
    target: (i) => i.memberId as string,
    approval: (i, state) => { const m = memberWithStage(state, i.memberId as string)!; const todo = itemsFor(m.profile, m.currentStage).filter((it) => resolveStatus(state, m.stateKey, it.id) === 'todo').length; return { title: `${m.chip} - connect information`, lines: [{ label: 'Institutions', after: (i.sources as string[]).join(', ') }, { label: 'Scope', after: `${STAGES[m.profile][m.currentStage]} stage, unchecked items: ${todo}` }], reversible: false, undo: 'You can disconnect, but the lookup record remains', onBehalfOf: m.id, source: 'Connect information' }; },
    run: (i, state) => {
      const m = memberWithStage(state, i.memberId as string);
      if (!m) return { result: { error: 'unknown member' } };
      const todo = itemsFor(m.profile, m.currentStage).filter((it) => resolveStatus(state, m.stateKey, it.id) === 'todo');
      let next = state;
      const changes = todo.map((it, idx) => { const st: Status = idx % 3 === 1 ? 'needs_check' : 'in_progress'; next = setStatus(next, m.stateKey, it.id, st); return { itemId: it.id, title: it.title, status: STATUS_LABEL[st] }; });
      next = { ...next, connected: { ...next.connected, [m.stateKey]: new Date().toISOString() } };
      return { result: { memberId: m.id, sources: i.sources, checked: changes.length, changes }, state: next };
    },
  },
  {
    name: 'run_external',
    description: 'Starts an action at the external institution linked to a checklist item (Hometax, Government24, Bokjiro and so on; mock connection). Needs approval. An unchecked item changes to in progress.',
    input_schema: schema({ itemId: str('Item id') }, ['itemId']),
    kind: 'approve', source: 'External connection',
    target: (i) => { const it = itemById(String(i.itemId)); return it ? memberOf(it.profile) : undefined; },
    approval: (i) => { const it = itemById(String(i.itemId)); const site = it ? linkFor(it) : { name: '-', url: '' }; return { title: `${site.name} - connect`, lines: [{ label: 'Item', after: it?.title ?? '' }, { label: 'Institution', after: `${site.name} (${site.url})` }, { label: 'What runs', after: 'Authentication -> look up information -> connect (mock)' }], reversible: true, undo: 'Can be disconnected; a connection record remains', onBehalfOf: it ? memberOf(it.profile) : 'me', source: 'External connection' }; },
    run: (i, state) => {
      const item = itemById(String(i.itemId));
      if (!item) return { result: { error: 'not found' } };
      const m = memberById(memberOf(item.profile))!;
      const site = linkFor(item);
      const before = resolveStatus(state, m.stateKey, item.id);
      const next = before === 'todo' || before === 'planned' ? setStatus(state, m.stateKey, item.id, 'in_progress') : state;
      return { result: { itemId: item.id, title: item.title, site: site.name, connected: true, status: STATUS_LABEL[resolveStatus(next, m.stateKey, item.id)] }, state: next };
    },
  },
  {
    name: 'get_playbook',
    description: 'Looks up the steps of a life event playbook (birth, child growing up, first job, marriage, illness, retirement, death, inheritance).',
    input_schema: schema({ event: str('Event name') }, ['event']),
    kind: 'read', source: 'Playbook',
    run: (i) => { const p = playbookByEvent(String(i.event)); return { result: p ?? { error: 'unknown event', options: playbooks.map((x) => x.event) } }; },
  },
  // ---- Financial actions (all mocks, approval required) ----
  {
    name: 'get_accounts',
    description: 'Looks up the accounts of family members (checking balance, ISA maturity funds, pension savings payments) and recent actions. Amounts are in units of 10,000 KRW.',
    input_schema: schema({ memberId: nullable('string', { enum: [...MEMBER_ENUM, null], description: 'null means all' }) }, ['memberId']),
    kind: 'read', source: 'Accounts',
    run: (i, state) => {
      const b = balances(state);
      const ids = i.memberId ? [i.memberId as string] : MEMBER_ENUM;
      return { result: { accounts: ids.map((id) => ({ memberId: id, ...ACCOUNTS[id], balance: b[id], display: fmtMan(b[id]) })), isa: { memberId: 'me', ...ISA_MATURITY, display: fmtMan(ISA_MATURITY.amount) }, pension: { memberId: 'me', ...PENSION_ACCOUNT, remaining: Math.max(0, PENSION_ACCOUNT.limit - PENSION_ACCOUNT.paidThisYear) }, recent: (state.ledger ?? []).slice(-5) } };
    },
  },
  {
    name: 'transfer_funds',
    edit: { amountKey: 'amount', memberKey: 'toMemberId', members: MEMBER_ENUM, memberLabel: 'Recipient' },
    description: 'Runs an account transfer (mock). Needs approval. Amounts are in units of 10,000 KRW. Money sent to a child is added to the assets of the child.',
    input_schema: schema({ fromMemberId: memberProp('Owner of the withdrawal account'), toMemberId: nullable('string', { enum: [...MEMBER_ENUM, null], description: 'When sending to a family member' }), toAccount: nullable('string', { description: 'Description of the destination when it is not family' }), amount: { type: 'integer', description: 'Units of 10,000 KRW' }, memo: nullable('string') }, ['fromMemberId', 'toMemberId', 'toAccount', 'amount', 'memo']),
    kind: 'approve', source: 'Account transfer',
    target: (i) => i.fromMemberId as string,
    approval: (i) => { const from = ACCOUNTS[i.fromMemberId as string]; const to = i.toMemberId ? `${ACCOUNTS[i.toMemberId as string].label} ${ACCOUNTS[i.toMemberId as string].number}` : String(i.toAccount ?? '-'); return { title: 'Account transfer', lines: [{ label: 'From account', after: `${from.label} ${from.number}` }, { label: 'To account', after: to }, { label: 'Amount', after: fmtMan(i.amount as number) }, { label: 'Fee', after: '0 KRW' }, ...(i.memo ? [{ label: 'Memo', after: String(i.memo) }] : []), ...extraAuthLine(i.amount as number)], reversible: false, undo: 'Cannot be canceled after the transfer', onBehalfOf: i.fromMemberId as string, source: 'Account transfer' }; },
    run: (i, state) => {
      const amount = i.amount as number; const from = i.fromMemberId as string; const to = (i.toMemberId as string | null) ?? null;
      const b = balances(state);
      if (b[from] < amount) return { result: { error: `Insufficient balance: ${ACCOUNTS[from].label} balance ${fmtMan(b[from])}` } };
      b[from] -= amount; if (to) b[to] += amount;
      let next: FamilyState = { ...state, balances: b };
      if (to === 'first') { const a = state.assets.first ?? EMPTY_ASSETS; next = { ...next, assets: { ...next.assets, first: { ...a, bank: a.bank + amount } } }; }
      next = ledgerPush(next, { type: 'transfer', title: `${ACCOUNTS[from].label} -> ${to ? ACCOUNTS[to].label : String(i.toAccount)}`, amount, memberId: from });
      return { result: { txId: receiptNo('TX'), status: 'Transfer complete', processedAt: now(), from: ACCOUNTS[from], to: to ? ACCOUNTS[to] : i.toAccount, amount: fmtMan(amount), fee: '0 KRW', balanceAfter: fmtMan(b[from]), note: to === 'first' ? 'Added to the assets of the child (checking). If this is a gift, check whether a gift tax return is needed.' : null }, state: next };
    },
  },
  {
    name: 'move_isa_to_pension',
    edit: { amountKey: 'amount', amountMax: ISA_MATURITY.amount },
    description: 'Moves ISA funds to a pension savings account (mock). Before maturity (2026.10.29) it books an automatic transfer for the maturity date. Do not decline because it has not matured; call it right away. Needs approval. 10% of the amount moved (up to 3,000,000 KRW) becomes extra tax credit limit.',
    input_schema: schema({ memberId: memberProp(), amount: nullable('integer', { description: 'Amount to move (units of 10,000 KRW). null means all' }) }, ['memberId', 'amount']),
    kind: 'approve', source: 'ISA and pension',
    target: (i) => i.memberId as string,
    approval: (i) => { const amt = Math.min((i.amount as number | null) ?? ISA_MATURITY.amount, ISA_MATURITY.amount); return { title: 'Move matured ISA to pension account', lines: [{ label: 'From account', after: `${ISA_MATURITY.account} (matures ${ISA_MATURITY.maturity})` }, { label: 'To account', after: PENSION_ACCOUNT.label }, { label: 'Amount', after: fmtMan(amt) }, { label: 'When it runs', after: `Maturity date ${ISA_MATURITY.maturity} - automatic transfer (scheduled)` }, { label: 'Tax credit', after: `Extra limit ${fmtMan(Math.min(Math.round(amt * 0.1), 300))}` }, ...extraAuthLine(amt)], reversible: true, undo: 'The booking can be canceled until the maturity date', onBehalfOf: i.memberId as string, source: 'ISA and pension' }; },
    run: (i, state) => {
      const amt = Math.min((i.amount as number | null) ?? ISA_MATURITY.amount, ISA_MATURITY.amount);
      const m = memberById('me')!;
      let next = setStatus(state, m.stateKey, 'couple-4-retire-01', 'done', `${fmtMan(amt)} moved to pension savings`);
      next = ledgerPush(next, { type: 'isa_to_pension', title: 'ISA to pension savings transfer booked', amount: amt, memberId: 'me' });
      return { result: { txId: receiptNo('PN'), status: `Transfer scheduled - runs automatically on ${ISA_MATURITY.maturity}`, scheduledFor: ISA_MATURITY.maturity, processedAt: now(), movedAmount: fmtMan(amt), from: ISA_MATURITY.account, to: PENSION_ACCOUNT.label, extraTaxCreditLimit: fmtMan(Math.min(Math.round(amt * 0.1), 300)), checklist: { itemId: 'couple-4-retire-01', status: 'Done' } }, state: next };
    },
  },
  {
    name: 'contribute_pension',
    edit: { amountKey: 'amount' },
    description: 'Pays into a pension savings account (mock). Needs approval. Returns what is left of the tax credit limit for this year (9,000,000 KRW) and the estimated tax credit.',
    input_schema: schema({ memberId: memberProp(), amount: { type: 'integer', description: 'Amount to pay in (units of 10,000 KRW)' } }, ['memberId', 'amount']),
    kind: 'approve', source: 'Pension',
    target: (i) => i.memberId as string,
    approval: (i) => ({ title: 'Pay into pension savings', lines: [{ label: 'From account', after: `${ACCOUNTS[i.memberId as string].label} ${ACCOUNTS[i.memberId as string].number}` }, { label: 'To account', after: PENSION_ACCOUNT.label }, { label: 'Amount', after: fmtMan(i.amount as number) }, { label: 'Tax credit', after: `Estimated ${fmtMan(Math.round((i.amount as number) * 0.165))} (at 16.5%, general information)` }, ...extraAuthLine(i.amount as number)], reversible: false, undo: 'Cannot be canceled - an early withdrawal takes back the tax credit', onBehalfOf: i.memberId as string, source: 'Pension' }),
    run: (i, state) => {
      const amount = i.amount as number; const id = i.memberId as string;
      const b = balances(state); if (b[id] < amount) return { result: { error: `Insufficient balance: balance ${fmtMan(b[id])}` } }; b[id] -= amount;
      const paid = PENSION_ACCOUNT.paidThisYear + (state.ledger ?? []).filter((l) => l.type === 'pension').reduce((n, l) => n + l.amount, 0) + amount;
      const remaining = Math.max(0, PENSION_ACCOUNT.limit - paid);
      const m = memberById('me')!;
      let next: FamilyState = { ...state, balances: b };
      next = setStatus(next, m.stateKey, 'couple-2-retire-01', remaining === 0 ? 'done' : 'in_progress', `Paid in this year: ${fmtMan(paid)}`);
      next = ledgerPush(next, { type: 'pension', title: 'Pay into pension savings', amount, memberId: id });
      return { result: { txId: receiptNo('PN'), status: 'Payment complete', processedAt: now(), amount: fmtMan(amount), paidThisYear: fmtMan(paid), remainingLimit: fmtMan(remaining), estimatedTaxCredit: fmtMan(Math.round(amount * 0.165)), balanceAfter: fmtMan(b[id]), checklist: { itemId: 'couple-2-retire-01', status: remaining === 0 ? 'Done' : 'In progress' } }, state: next };
    },
  },
  {
    name: 'enroll_product',
    description: 'Submits an enrollment for the insurance or financial plan the user picked (mock). Needs approval. Never recommends a product and only uses the plan the user named. With just the plan name (A/B), the monthly premium is filled in automatically, so call it right away without asking back.',
    input_schema: schema({ memberId: memberProp('Policyholder'), itemId: nullable('string', { description: 'Linked checklist item id. For child insurance, child-0-insurance-01' }), product: str('Name of the plan or product to enroll in, e.g. Plan A'), monthlyPremium: nullable('integer', { description: 'Monthly premium (KRW). null if unknown' }) }, ['memberId', 'itemId', 'product', 'monthlyPremium']),
    kind: 'approve', source: 'Insurance core',
    target: (i) => i.memberId as string,
    approval: (i) => { const premium = resolvePremium(i); return { title: 'Submit enrollment', lines: [{ label: 'Policyholder', after: memberById(i.memberId as string)?.name ?? '' }, { label: 'Product', after: String(i.product) }, ...(premium ? [{ label: 'Monthly premium', after: fmtWon(premium) }] : []), { label: 'First payment', after: '2026.11.05' }, { label: 'Process', after: 'Application -> review (1-2 business days) -> policy issued' }], reversible: true, undo: 'Can be withdrawn (within 15 days of receiving the policy)', onBehalfOf: i.memberId as string, source: 'Insurance core' }; },
    run: (i, state) => {
      let next = state;
      const premium = resolvePremium(i);
      const item = i.itemId ? itemById(String(i.itemId)) : /child|infant|prenatal/i.test(String(i.product)) ? itemById('child-0-insurance-01') : undefined;
      if (item) next = setStatus(next, memberById(memberOf(item.profile))!.stateKey, item.id, 'in_progress', `${String(i.product)} enrollment received - under review`);
      next = ledgerPush(next, { type: 'enroll', title: `${String(i.product)} enrollment`, amount: premium ? Math.round(premium / 10000) : 0, memberId: i.memberId as string });
      return { result: { policyNo: receiptNo('PL'), status: 'Enrollment received - under review', product: i.product, monthlyPremium: premium ? fmtWon(premium) : null, firstPaymentDate: '2026.11.05', eta: 'Policy issued in 1-2 business days', checklist: item ? { itemId: item.id, status: 'In progress' } : null }, state: next };
    },
  },
  {
    name: 'cancel_service',
    description: 'Submits the cancellation of a service such as a card, subscription, automatic payment or insurance rider (mock). Needs approval.',
    input_schema: schema({ memberId: memberProp(), service: str('Name of the service to cancel'), itemId: nullable('string', { description: 'Linked checklist item id' }) }, ['memberId', 'service', 'itemId']),
    kind: 'approve', source: 'Cancellation',
    target: (i) => i.memberId as string,
    approval: (i) => ({ title: 'Submit cancellation', lines: [{ label: 'Target', after: String(i.service) }, { label: 'In the name of', after: memberById(i.memberId as string)?.name ?? '' }, { label: 'Takes effect', after: 'From the next billing date - no refund for the remaining period' }], reversible: false, undo: 'Cannot be restored - only a new enrollment is possible', onBehalfOf: i.memberId as string, source: 'Cancellation' }),
    run: (i, state) => {
      let next = state;
      const item = i.itemId ? itemById(String(i.itemId)) : undefined;
      if (item) next = setStatus(next, memberById(memberOf(item.profile))!.stateKey, item.id, 'done', `${String(i.service)} - canceled`);
      next = ledgerPush(next, { type: 'cancel', title: `${String(i.service)} - cancellation`, amount: 0, memberId: i.memberId as string });
      return { result: { requestNo: receiptNo('CN'), status: 'Cancellation received', service: i.service, effective: 'Next billing date', checklist: item ? { itemId: item.id, status: 'Done' } : null }, state: next };
    },
  },
  {
    name: 'submit_claim',
    edit: { amountKey: 'amount', memberKey: 'memberId', members: ['me', 'spouse', 'parents'], memberLabel: 'Insured person' },
    description: 'Files an insurance claim (mock). Matches the treatment or hospital stay with the policies and returns the claimable amount and the document status. Needs approval.',
    input_schema: schema({ memberId: memberProp('Insured person'), event: str('Reason for the claim, e.g. 2026.10 hospital stay'), amount: nullable('integer', { description: 'Claim amount (units of 10,000 KRW). null to calculate it automatically' }) }, ['memberId', 'event', 'amount']),
    kind: 'approve', source: 'Insurance core',
    target: (i) => i.memberId as string,
    approval: (i) => ({ title: 'File insurance claim', lines: [{ label: 'Insured person', after: memberById(i.memberId as string)?.name ?? '' }, { label: 'Reason', after: String(i.event) }, { label: 'Policies', after: 'Medical expenses, daily hospital cash' }, { label: 'Estimated amount', after: fmtMan((i.amount as number | null) ?? 82) }, { label: 'Deposit account', after: `${ACCOUNTS[i.memberId as string].label} ${ACCOUNTS[i.memberId as string].number}` }], reversible: true, undo: 'Can be canceled until the review starts', onBehalfOf: i.memberId as string, source: 'Insurance core' }),
    run: (i, state) => {
      const amount = (i.amount as number | null) ?? 82;
      let next = state;
      if (i.memberId === 'parents') next = setStatus(next, 'parents', 'parent-1-insurance-01', 'in_progress', `Claim filed: ${fmtMan(amount)}`);
      next = ledgerPush(next, { type: 'claim', title: `Insurance claim filed (${String(i.event)})`, amount, memberId: i.memberId as string });
      return { result: { claimNo: receiptNo('CL'), status: 'Claim received - under review', contracts: ['Medical expenses 620,000 KRW', 'Daily hospital cash 200,000 KRW'], estimatedAmount: fmtMan(amount), paymentEta: '3 business days', documents: [{ name: 'Diagnosis', status: 'Collected' }, { name: 'Treatment receipts', status: 'Collected' }, { name: 'Hospital stay certificate', status: 'Requested from the hospital automatically' }], payTo: ACCOUNTS[i.memberId as string] }, state: next };
    },
  },
];

export const toolByName = (name: string) => tools.find((t) => t.name === name);

// Strict schemas are allowed for up to 20 tools, so apply them only to the write and approve tools
export const toolParams = tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.input_schema as unknown as { type: 'object'; [k: string]: unknown }, ...(t.kind === 'read' ? {} : { strict: true as const }) }));

export function familySummary(state: FamilyState) {
  return allMembers(state).map((m) => `- ${m.chip} ${m.name} (${m.ageLabel}): ${m.profile === 'parent' ? 'parent' : m.profile === 'couple' ? 'couple' : 'child'} checklist, current stage ${STAGES[m.profile][m.currentStage]}, consent to act: ${state.consents[m.id]?.execute ? 'yes' : 'none'}`).join('\n');
}

export const CATEGORY_LIST: Category[] = CATEGORY_ORDER;
export { TODAY, parseMMDD, members };
