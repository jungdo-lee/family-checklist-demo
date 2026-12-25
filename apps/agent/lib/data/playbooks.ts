// Example steps for each life event. Written for the demo from publicly known programs
export interface PlaybookStep { title: string; category: 'Insurance' | 'Gifts and tax' | 'Investing and pension' | 'Guidance' }
export interface Playbook { event: string; trigger: string; steps: PlaybookStep[] }

export const playbooks: Playbook[] = [
  { event: 'birth', trigger: 'When a child is born', steps: [
    { title: 'Register the birth and apply for support', category: 'Guidance' },
    { title: 'Check the infant checkup schedule', category: 'Guidance' },
    { title: 'Compare child insurance', category: 'Insurance' },
    { title: 'Open an account for the child', category: 'Investing and pension' },
  ] },
  { event: 'child growing up', trigger: 'When a child starts school', steps: [
    { title: 'Plan pocket money', category: 'Guidance' },
    { title: 'Look into a housing subscription account', category: 'Investing and pension' },
    { title: 'Check past gift tax returns', category: 'Gifts and tax' },
  ] },
  { event: 'first job', trigger: 'When the first paycheck arrives', steps: [
    { title: 'Make a monthly budget', category: 'Guidance' },
    { title: 'Build an emergency fund', category: 'Investing and pension' },
    { title: 'Gather documents for the tax settlement', category: 'Gifts and tax' },
  ] },
  { event: 'marriage', trigger: 'When you start living together', steps: [
    { title: 'Choose an account for living costs', category: 'Guidance' },
    { title: 'Compare each other\'s insurance', category: 'Insurance' },
    { title: 'Check the marriage gift deduction', category: 'Gifts and tax' },
  ] },
  { event: 'illness', trigger: 'When a family member is sick or in the hospital', steps: [
    { title: 'Gather receipts and the diagnosis', category: 'Guidance' },
    { title: 'File an insurance claim', category: 'Insurance' },
    { title: 'Check for a medical cost cap refund', category: 'Guidance' },
    { title: 'Keep documents for the medical deduction', category: 'Gifts and tax' },
  ] },
  { event: 'retirement', trigger: 'When retirement is near', steps: [
    { title: 'Check the account for the severance pay', category: 'Investing and pension' },
    { title: 'Look up the expected pension', category: 'Investing and pension' },
    { title: 'Make a budget for retirement', category: 'Guidance' },
  ] },
  { event: 'death', trigger: 'When a family member has passed away', steps: [
    { title: 'Register the death', category: 'Guidance' },
    { title: 'Look up assets with the one-stop inheritance service', category: 'Guidance' },
    { title: 'Check the survivor pension and insurance', category: 'Insurance' },
  ] },
  { event: 'inheritance', trigger: 'When you inherit', steps: [
    { title: 'List assets and debts', category: 'Guidance' },
    { title: 'Check the deadline to accept or renounce', category: 'Guidance' },
    { title: 'Check the inheritance tax deadline', category: 'Gifts and tax' },
  ] },
];

export const playbookByEvent = (event: string) => playbooks.find((p) => event.toLowerCase().includes(p.event));
