import type { ProfileType } from './types';

export const STAGE_DESC: Record<ProfileType, string[]> = {
  parent: ['Check pensions and everyday benefits', 'Prepare for medical bills and financial fraud', 'Look at care costs and support programs', 'Put assets and wishes in order', 'Handle the paperwork the family has to do'],
  couple: ['Get ready to live together', 'Balance childcare and work', 'Build pensions and savings', 'Plan living costs after retirement', 'Take care of what comes around every year'],
  child: ['Get the support available after birth', 'Build good money habits', 'Sort out what changes with adulthood', 'Manage the first paychecks', 'Get ready to live alone'],
};

// Parent profile: shortcuts that pick a stage by health
export const PARENT_HEALTH: { label: string; stage: number }[] = [
  { label: 'They are in good health', stage: 0 },
  { label: 'They see the doctor often', stage: 1 },
  { label: 'They need daily care', stage: 2 },
];
