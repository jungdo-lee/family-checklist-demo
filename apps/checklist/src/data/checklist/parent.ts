import { def } from '../types';

export const parentItems = [
  // 1. Healthy aging
  ...def('parent', 0, 'Benefits', [
    ['Check Basic Pension eligibility', 'From age 65 it depends on the recognized income'],
    ['Decide when to start the National Pension', 'Starting later raises the monthly amount'],
    ['Apply for the phone bill discount', 'Basic Pension recipients can get a discount on mobile bills'],
    ['Use the senior transit benefits', 'The subway is free from age 65'],
  ]),
  ...def('parent', 0, 'Tax', [
    ['Register the parents as dependents', 'If they meet the income and age limits, you get the basic deduction'],
  ]),
  ...def('parent', 0, 'Retirement', [
    ['List the parents\' monthly income and spending', 'Put pensions and living costs in one table'],
  ]),
  ...def('parent', 0, 'Insurance', [
    ['Check the medical insurance renewal premium', 'Check the new premium before the renewal date'],
    ['Book this year\'s health checkup', 'See whether this is a national checkup year for them'],
  ]),
  // 2. Health care
  ...def('parent', 1, 'Insurance', [
    ['Claim insurance for hospital bills', 'Collect the receipts and the diagnosis, then claim'],
    ['Name a designated claimant', 'A family member can claim when they cannot do it themselves'],
    ['Check for a medical cost cap refund', 'Amounts above the yearly cap can be refunded'],
  ]),
  ...def('parent', 1, 'Living and safety', [
    ['Turn on delayed transfers against phishing', 'You can cancel a transfer within a set time'],
    ['Cancel unused cards', 'Fewer cards means less risk of theft and loss'],
  ]),
  // 3. Long-term care
  ...def('parent', 2, 'Benefits', [
    ['Apply for long-term care', 'After you apply, a home visit decides the grade'],
    ['Set a budget for care costs', 'Compare the cost of home care and a facility'],
  ]),
  ...def('parent', 2, 'Tax', [
    ['Gather the parents\' medical receipts for the deduction', 'The person who really paid gets the medical tax credit'],
  ]),
  // 4. Estate planning
  ...def('parent', 3, 'Estate', [
    ['List all assets', 'Write down deposits, property, insurance and loans in one place'],
    ['Learn about the types of wills', 'Handwritten and notarized wills have different requirements'],
    ['Make a rough estimate of the inheritance tax', 'See the expected tax after deductions'],
  ]),
  // 5. After a death
  ...def('parent', 4, 'Estate', [
    ['Look up assets with the one-stop inheritance service', 'Finance, tax and land records in one search'],
    ['Decide to accept or renounce the inheritance', 'Decide within 3 months of learning about the inheritance'],
    ['Claim the survivor pension', 'Check this if they ever paid into the National Pension'],
  ]),
];
