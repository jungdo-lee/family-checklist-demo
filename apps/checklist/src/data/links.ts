import type { ChecklistItem } from './types';

interface Site {
  name: string;
  url: string;
}

const SITES = {
  nps: { name: 'National Pension Service', url: 'https://www.nps.or.kr' },
  basic: { name: 'Basic Pension', url: 'https://basicpension.mohw.go.kr' },
  hometax: { name: 'Hometax', url: 'https://www.hometax.go.kr' },
  gov24: { name: 'Government24', url: 'https://www.gov.kr' },
  nhis: { name: 'National Health Insurance', url: 'https://www.nhis.or.kr' },
  ltc: { name: 'Long-Term Care Insurance', url: 'https://www.longtermcare.or.kr' },
  bokjiro: { name: 'Bokjiro', url: 'https://www.bokjiro.go.kr' },
  payinfo: { name: 'Payinfo', url: 'https://www.payinfo.or.kr' },
  insure: { name: 'Find My Insurance', url: 'https://cont.insure.or.kr' },
  fine: { name: 'FINE financial consumer portal', url: 'https://fine.fss.or.kr' },
  applyhome: { name: 'Cheongyak Home', url: 'https://www.applyhome.co.kr' },
  kosaf: { name: 'Korea Student Aid Foundation', url: 'https://www.kosaf.go.kr' },
  wetax: { name: 'Wetax', url: 'https://www.wetax.go.kr' },
  work24: { name: 'Work24', url: 'https://www.work24.go.kr' },
  gohyang: { name: 'Hometown Love e-Eum', url: 'https://ilovegohyang.go.kr' },
  iros: { name: 'Internet Registry Office', url: 'https://www.iros.go.kr' },
} satisfies Record<string, Site>;

const RULES: [RegExp, Site][] = [
  [/basic pension/i, SITES.basic],
  [/national pension|survivor pension/i, SITES.nps],
  [/long-term care/i, SITES.ltc],
  [/health checkup|medical cost|medical receipts/i, SITES.nhis],
  [/scholarship|student loan/i, SITES.kosaf],
  [/housing subscription/i, SITES.applyhome],
  [/parental leave|reduced hours/i, SITES.work24],
  [/hometown|donation/i, SITES.gohyang],
  [/property tax|local tax/i, SITES.wetax],
  [/registry/i, SITES.iros],
  [/insurance|claimant|beneficiary|policyholder/i, SITES.insure],
  [/dormant|\bcards?\b|automatic|delayed transfer|shared account|open an account/i, SITES.payinfo],
  [/retirement pension|\bIRP\b|\bISA\b|pension account|invest|phishing/i, SITES.fine],
  [/tax credit|deduction|gift|inheritance tax|amended return|tax settlement|year-end tax|refund/i, SITES.hometax],
  [/parental benefit|voucher|childcare|discount|support/i, SITES.bokjiro],
];

export function linkFor(item: ChecklistItem): Site {
  for (const [re, site] of RULES) if (re.test(item.title)) return site;
  return SITES.gov24;
}
