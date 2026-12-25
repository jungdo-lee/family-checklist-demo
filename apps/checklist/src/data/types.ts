export type ProfileType = 'parent' | 'couple' | 'child';

export type Category =
  | 'Benefits'
  | 'Tax'
  | 'Retirement'
  | 'Estate'
  | 'Insurance'
  | 'Living and safety'
  | 'Assets';

export type Status = 'todo' | 'in_progress' | 'needs_check' | 'planned' | 'done';

export interface ChecklistItem {
  id: string;
  profile: ProfileType;
  stageIndex: number;
  category: Category;
  title: string;
  description: string;
  link?: string;
}

export interface Member {
  id: string;
  chip: string;
  name: string;
  relation: string;
  ageLabel: string;
  avatar: string;
  profile: ProfileType;
  currentStage: number;
  stateKey: string;
  stageHint?: string;
  connectLabel: string;
}

export interface ItemState {
  status: Status;
  memo?: string;
}

export const STAGES: Record<ProfileType, string[]> = {
  parent: ['Healthy aging', 'Health care', 'Long-term care', 'Estate planning', 'After a death'],
  couple: ['Newlyweds', 'Raising children', 'Building assets', 'Preparing to retire', 'Every year'],
  child: ['Ages 0-6', 'School years', 'College and adult', 'First job', 'Moving out'],
};

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'Not checked',
  in_progress: 'In progress',
  needs_check: 'Needs review',
  planned: 'Planned',
  done: 'Done',
};

export const CATEGORY_KEY: Record<Category, string> = {
  'Benefits': 'benefit',
  'Tax': 'tax',
  'Retirement': 'retire',
  'Estate': 'legacy',
  'Insurance': 'insurance',
  'Living and safety': 'life',
  'Assets': 'asset',
};

export const CATEGORY_ORDER: Category[] = ['Benefits', 'Tax', 'Retirement', 'Assets', 'Estate', 'Insurance', 'Living and safety'];

export function def(
  profile: ProfileType,
  stageIndex: number,
  category: Category,
  rows: [string, string][],
): ChecklistItem[] {
  return rows.map(([title, description], i) => ({
    id: `${profile}-${stageIndex}-${CATEGORY_KEY[category]}-${String(i + 1).padStart(2, '0')}`,
    profile,
    stageIndex,
    category,
    title,
    description,
  }));
}
