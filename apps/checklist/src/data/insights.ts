import type { Category } from './types';

export interface Insight {
  pill: string;
  title: string;
  body: string;
  cta?: { category: Category; label: string; itemId: string };
  actions?: { label: string; itemId: string }[];
}

export const insights: Record<string, Insight> = {
  parents: {
    pill: 'Worth checking',
    title: 'The parents were left out\nof the last tax settlement',
    body: 'If they qualified, you can get the money back with an amended return within 5 years.',
    cta: { category: 'Tax', label: 'See the requirements', itemId: 'parent-0-tax-01' },
  },
  me: {
    pill: 'By year-end',
    title: 'You still have room in your\npension account limit',
    body: 'Check what you paid in this year and what is left.',
    cta: { category: 'Retirement', label: 'Check the limit', itemId: 'couple-2-retire-01' },
  },
  spouse: {
    pill: 'To decide together',
    title: 'Who should claim\nthe child tax credit?',
    body: 'Compare your incomes and taxes, then choose one person.',
    cta: { category: 'Tax', label: 'See the item', itemId: 'couple-1-tax-01' },
  },
  first: {
    pill: 'First savings',
    title: 'Money in the child\'s account?\nCheck the gift tax return too',
    body: 'A minor child can receive up to 20,000,000 KRW over 10 years under the gift deduction.',
    actions: [
      { label: 'See gift tax return', itemId: 'child-0-asset-02' },
      { label: 'See automatic savings', itemId: 'child-0-asset-03' },
    ],
  },
};
