import { def } from '../types';

export const coupleItems = [
  // 1. Newlyweds
  ...def('couple', 0, 'Tax', [
    ['Check the monthly rent tax credit', 'Available if the household owns no home and meets the income limit'],
  ]),
  ...def('couple', 0, 'Living and safety', [
    ['Open a shared account for living costs', 'Decide the monthly amount and what it pays for'],
    ['Register your move and get a fixed date', 'A basic step that protects your deposit'],
    ['Look into jeonse deposit insurance', 'If you worry about getting the deposit back, check the requirements'],
  ]),
  // 2. Raising children
  ...def('couple', 1, 'Benefits', [
    ['Apply for parental leave pay', 'Apply at a job center or Work24 after the leave starts'],
    ['Apply for childcare support', 'Part of the fee is covered depending on income'],
  ]),
  ...def('couple', 1, 'Tax', [
    ['Decide who claims the child tax credit', 'If you both work, only one of you can claim it'],
  ]),
  ...def('couple', 1, 'Insurance', [
    ['Check the child discount on car insurance', 'Families with young children may get a lower premium'],
  ]),
  // 3. Building assets
  ...def('couple', 2, 'Retirement', [
    ['Check the pension account tax credit limit', 'Pension savings and IRP together count up to 9,000,000 KRW a year'],
    ['Review your retirement pension returns', 'Check where the money is invested'],
    ['Look up your expected National Pension', 'See the expected amount from what you have paid so far'],
  ]),
  // 4. Preparing to retire
  ...def('couple', 3, 'Retirement', [
    ['Make a monthly budget for retirement', 'Compare the expected pension with your living costs'],
    ['Look into a home pension', 'It pays you every month while you live in your home'],
  ]),
  ...def('couple', 3, 'Insurance', [
    ['Check when insurance payments end', 'See whether any premiums continue after retirement'],
  ]),
  ...def('couple', 3, 'Estate', [
    ['Check the insurance beneficiary', 'Make sure the right person is named'],
  ]),
  // 5. Every year
  ...def('couple', 4, 'Retirement', [
    ['Move the matured ISA funds', 'Moving them to a pension account raises your tax credit limit'],
    ['Find dormant deposits', 'Look up accounts you have not used for a long time in one place'],
  ]),
  ...def('couple', 4, 'Tax', [
    ['Request a refund for missed deductions', 'You can get back deductions missed in the last 5 years'],
    ['Check the property tax due dates', 'For homes it is paid in two parts, in July and September'],
    ['Gather tax settlement documents early', 'Collect receipts that the online tax service does not include'],
  ]),
];
