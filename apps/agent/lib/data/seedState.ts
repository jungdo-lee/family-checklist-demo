import type { Status } from './types';

// Starting state of the demo. Values changed by the user are saved in the store and take priority.
export const seedState: Record<string, Record<string, Status>> = {
  parents: {
    'parent-0-benefit-02': 'in_progress',
    'parent-0-retire-01': 'done',
    'parent-0-insurance-01': 'needs_check',
    'parent-0-insurance-02': 'in_progress',
  },
  first: {
    'child-0-benefit-01': 'done',
    'child-0-benefit-02': 'in_progress',
    'child-0-tax-01': 'planned',
    'child-0-asset-01': 'done',
    'child-0-asset-02': 'needs_check',
    'child-0-insurance-01': 'in_progress',
  },
  couple: {
    'couple-1-benefit-01': 'done',
    'couple-1-tax-01': 'needs_check',
    'couple-4-retire-01': 'needs_check',
    'couple-2-retire-01': 'in_progress',
  },
};
