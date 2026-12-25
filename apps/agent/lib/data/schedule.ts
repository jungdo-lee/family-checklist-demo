export interface WeeklyTask {
  id: string;
  memberId: string;
  itemId: string;
  tag: string;
  // Due date (MM.DD). D-day is counted from the demo reference date
  due?: string;
  title: string;
  description?: string;
  cta?: string;
  featured?: boolean;
  // 'One thing for today' briefing: why to do it now, expected time (minutes), what you need, name of the deadline (goes before the D-day), request to send to the assistant
  why?: string;
  minutes?: number;
  prep?: string;
  deadline?: string;
  prompt?: string;
  // What you gain by doing it. Use only amounts backed by the data
  gain?: string;
}

export interface FamilyEvent {
  date: string;
  title: string;
}

export interface QuickAction {
  id: string;
  memberId: string;
  itemId: string;
  kind: 'plain' | 'rx';
  label: string;
  title: string;
  description: string;
  rxLabel?: string;
  points?: number;
}

export const weeklyTasks: WeeklyTask[] = [
  { id: 'w0', memberId: 'parents', itemId: 'parent-0-insurance-01', tag: 'Mother - medical insurance', due: '10.14', deadline: 'Renewal', title: 'Check my mother\'s insurance renewal premium', description: 'Check the new premium before the renewal date', cta: 'Check the renewal', why: 'The new premium applies once the renewal date passes.', minutes: 2, prompt: 'Check the renewal of my mother\'s medical insurance', gain: 'Know the new premium in advance' },
  { id: 'w1', memberId: 'me', itemId: 'couple-4-retire-01', tag: 'Me - ISA maturity', due: '10.29', deadline: 'Maturity date', title: 'Move the matured ISA\ninto a pension account', description: 'Raises your tax credit limit', cta: 'Move to pension account', featured: true, why: 'Moving the matured funds to a pension account adds to your tax credit limit (up to 3,000,000 KRW).', minutes: 3, prep: 'your PIN', prompt: 'Move all of my matured ISA into my pension account', gain: 'Up to 3,000,000 KRW of extra tax credit limit' },
  { id: 'w2', memberId: 'parents', itemId: 'parent-1-insurance-02', tag: 'Parents', title: 'Name a designated claimant', description: 'A family member can claim insurance for them', why: 'If you set this up in advance, a family member can claim when they cannot do it themselves.', minutes: 5, prep: 'Consent from the parents', prompt: 'Go ahead and name a designated claimant for my parents now', gain: 'Family can claim on their behalf' },
  { id: 'w3', memberId: 'first', itemId: 'child-0-insurance-01', tag: 'First child', title: 'Finish comparing child insurance', description: 'Comparing 2 example plans', why: 'Once you pick a plan, the enrollment can be submitted.', minutes: 3, prep: 'a choice of Plan A or B', prompt: 'Compare the child insurance plans for my first child and go ahead with enrollment', gain: 'Insurance comparison finished' },
];

export const familyEvents: FamilyEvent[] = [
  { date: '10.14', title: 'Mother\'s medical insurance renewal' },
  { date: '10.18', title: 'Dinner with the parents' },
  { date: '11.25', title: 'Automatic pension savings payment' },
  { date: '12.31', title: 'Last day to pay into the pension account' },
];

export const quickActions: QuickAction[] = [
  { id: 'q1', memberId: 'first', itemId: 'child-0-asset-03', kind: 'plain', label: 'First child - savings', title: 'Automatic savings every month', description: 'Start with a small amount' },
  { id: 'q2', memberId: 'parents', itemId: 'parent-1-insurance-02', kind: 'rx', label: 'Parents - insurance', title: 'Have you chosen who can\nclaim insurance for them?', description: 'No one is named yet', rxLabel: 'Suggested - name a claimant', points: 8 },
  { id: 'q3', memberId: 'me', itemId: 'couple-2-retire-01', kind: 'rx', label: 'Me - pension', title: 'Check this year\'s\npension account limit', description: 'You can still pay in more', rxLabel: 'Suggested - check the limit', points: 5 },
];
