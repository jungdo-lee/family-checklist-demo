// Mock accounts and balances for financial actions (units of 10,000 KRW). All demo data
export const ACCOUNTS: Record<string, { bank: string; number: string; label: string }> = {
  me: { bank: 'Demo Bank checking', number: '110-***-1234', label: 'Kim Minjun main account' },
  spouse: { bank: 'Demo Bank checking', number: '110-***-5678', label: 'Park Jiwoo main account' },
  parents: { bank: 'Demo Bank checking', number: '110-***-3456', label: 'Father pension account' },
  first: { bank: 'Demo Bank checking', number: '110-***-9012', label: 'Kim Haram checking' },
};
export const DEFAULT_BALANCES: Record<string, number> = { me: 2350, spouse: 1820, parents: 640, first: 0 };
export const ISA_MATURITY = { amount: 3200, maturity: '2026.10.29', account: 'ISA ***-4410' };
export const PENSION_ACCOUNT = { label: 'Pension savings ***-7788', paidThisYear: 600, limit: 900 };
export const INSURANCE_OPTIONS = ['Plan A - 32,000 KRW a month - daily hospital cash included', 'Plan B - 45,000 KRW a month - medical + injury cover'];
export const PREMIUM_BY_PLAN: Record<string, number> = { A: 32000, B: 45000 };
export const fmtWon = (n: number) => `${n.toLocaleString()} KRW`;

let seq = 0;
export const receiptNo = (prefix: string) => `${prefix}-2026-1008-${String(1000 + ((Date.now() + seq++) % 9000)).padStart(4, '0')}`;
