export interface WeeklyTask {
  id: string;
  memberId: string;
  itemId: string;
  tag: string;
  dday?: string;
  title: string;
  description?: string;
  cta?: string;
  featured?: boolean;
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
  { id: 'w1', memberId: 'me', itemId: 'couple-4-retire-01', tag: 'Me - ISA maturity', dday: 'D-21', title: 'Decide where to move\nthe matured ISA funds', cta: 'See how to move it', featured: true },
  { id: 'w2', memberId: 'parents', itemId: 'parent-1-insurance-02', tag: 'Parents', title: 'Name a designated claimant', description: 'A family member can claim insurance for them' },
  { id: 'w3', memberId: 'first', itemId: 'child-0-insurance-01', tag: 'First child', title: 'Finish comparing child insurance', description: 'Comparing 2 example plans' },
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
