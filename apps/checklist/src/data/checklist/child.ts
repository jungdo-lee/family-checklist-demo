import { def } from '../types';

export const childItems = [
  // 1. Ages 0-6
  ...def('child', 0, 'Benefits', [
    ['Check that you receive the parental benefit', 'You can apply together with the child allowance'],
    ['Use the First Meeting Voucher balance', 'Demo balance 800,000 KRW, check the expiry date'],
    ['Schedule infant health checkups', 'Check the right time for the child\'s age in months'],
  ]),
  ...def('child', 0, 'Tax', [
    ['Claim the birth tax credit', 'Claim it in the tax settlement for the year of birth'],
  ]),
  ...def('child', 0, 'Assets', [
    ['Open an account in the child\'s name', 'Prepare documents such as the family relation certificate'],
    ['File a gift tax return', 'A minor child gets a deduction of up to 20,000,000 KRW over 10 years'],
    ['Set up automatic monthly savings', 'Start with a small amount'],
  ]),
  ...def('child', 0, 'Insurance', [
    ['Compare child insurance and enroll', 'Comparing 2 example plans'],
  ]),
  // 2. School years
  ...def('child', 1, 'Assets', [
    ['Open a housing subscription account', 'Check how the subscription period and payments are counted'],
  ]),
  ...def('child', 1, 'Living and safety', [
    ['Start managing pocket money', 'Split it into spending, saving and sharing'],
    ['Set a smartphone payment limit', 'You can block small mobile payments or lower the limit'],
  ]),
  // 3. College and adult
  ...def('child', 2, 'Benefits', [
    ['Apply for a national scholarship', 'Apply in the set period each semester'],
  ]),
  ...def('child', 2, 'Tax', [
    ['Check the college tuition deduction', 'See whether it counts for the education tax credit'],
  ]),
  ...def('child', 2, 'Insurance', [
    ['Change the insurance policyholder', 'Decide whether to move the policy to their own name as an adult'],
  ]),
  // 4. First job
  ...def('child', 3, 'Benefits', [
    ['Look into rent support for young adults', 'Check the age, income and residence requirements'],
  ]),
  ...def('child', 3, 'Assets', [
    ['Build an emergency fund', 'Aim for three months of living costs'],
    ['Prepare for the first tax settlement', 'Collect card, rent and insurance premium records'],
  ]),
  // 5. Moving out
  ...def('child', 4, 'Tax', [
    ['Look into the marriage gift deduction', 'Gifts within 2 years before or after the wedding get an extra deduction'],
  ]),
  ...def('child', 4, 'Living and safety', [
    ['Put utility bills in your own name', 'Move electricity, gas and internet to your name'],
    ['Check the lease contract', 'Read the property register and special terms before signing'],
  ]),
];
