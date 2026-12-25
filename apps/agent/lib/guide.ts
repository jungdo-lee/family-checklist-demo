export type GuideGroup = 'Whole family' | 'Me and spouse' | 'Parents' | 'First child' | 'Actions' | 'Out of scope';

export interface GuideEntry {
  id: string;
  group: GuideGroup;
  question: string;
  does: string;
  intent: string;
  target?: string;
  patterns: string[];
  featured?: boolean;
}

export const guide: GuideEntry[] = [
  { id: 'G1', group: 'Whole family', question: 'What does our family need to do this week?', does: 'Summarizes the tasks for this week and adds action buttons', intent: 'weekly.tasks', patterns: ['need to do', 'to-do', 'steps after a birth', 'after-birth tasks', 'this week'], featured: true },
  { id: 'G2', group: 'Whole family', question: 'Show me upcoming family events', does: 'Shows 4 family events with their D-day', intent: 'events.list', patterns: ['events', 'schedule', 'calendar'] },
  { id: 'G3', group: 'Whole family', question: 'Is there anything I must do before December 31?', does: 'Groups year-end deadlines with the tax credit limit items', intent: 'events.deadline', patterns: ['december', 'year-end', 'must do before', 'deadline'] },
  { id: 'G4', group: 'Whole family', question: 'Suggest something I can do right now', does: 'Suggests 3 cards you can act on now, with their scores', intent: 'quick.actions', patterns: ['right now', 'suggest something', 'what can i do'] },
  { id: 'G5', group: 'Me and spouse', question: 'My ISA is maturing. What are my options?', does: 'Finds the ISA maturity item, explains the move to a pension account and adds an action button', intent: 'item.isa', target: 'me', patterns: ['my isa', 'matured isa', 'individual savings account'], featured: true },
  { id: 'G6', group: 'Me and spouse', question: 'Have I used all my tax credits this year?', does: 'Sums up the remaining pension account limit and the unfinished tax items', intent: 'tax.review', target: 'me', patterns: ['tax credit', 'tax deduction', 'save on tax'] },
  { id: 'G7', group: 'Me and spouse', question: 'Should my spouse or I claim the child tax credit?', does: 'Gives general information on the item and its needs-review status', intent: 'item.childtax', target: 'me', patterns: ['child tax credit', 'child deduction', 'who should claim'] },
  { id: 'G8', group: 'Me and spouse', question: 'Did I apply for parental leave pay?', does: 'Checks the item status (done) and tells you', intent: 'item.status', target: 'me', patterns: ['parental leave'] },
  { id: 'G9', group: 'Parents', question: 'What benefits can my parents get this year?', does: 'Lists the benefit items of the parents\' current stage by status', intent: 'checklist.benefit', target: 'parents', patterns: ['benefits', 'subsidy', 'discount'], featured: true },
  { id: 'G10', group: 'Parents', question: 'My parents were left out of last year\'s tax settlement. What can I do?', does: 'Explains the missed refund and the amended return item, with a button to connect to Hometax', intent: 'insight.parents', target: 'parents', patterns: ['tax settlement', 'left out', 'refund', 'amended return'] },
  { id: 'G11', group: 'Parents', question: 'My father is in the hospital. What should I do?', does: 'Suggests the illness steps and the insurance items of the health care stage in order, and gets the parents\' consent before acting', intent: 'playbook.illness', target: 'parents', patterns: ['in the hospital', 'to the hospital', 'sick', 'surgery'], featured: true },
  { id: 'G12', group: 'Parents', question: 'Connect my parents\' information and check it', does: 'Confirms the institutions (approval), then checks the unchecked items automatically', intent: 'connect', target: 'parents', patterns: ['Connect information', 'connect my', 'connect the', 'and check it'] },
  { id: 'G13', group: 'Parents', question: 'My parents\' health got worse, change their stage', does: 'Changes the life stage to health care (approval) and explains the items of the new stage', intent: 'stage.update', target: 'parents', patterns: ['change their stage', 'life stage', 'health got worse'] },
  { id: 'G14', group: 'First child', question: 'How much can I gift to my first child?', does: 'Works out the reported gifts and the remaining deduction limit', intent: 'assets.gift', target: 'first', patterns: ['gift', 'how much can i'], featured: true },
  { id: 'G15', group: 'First child', question: 'Add 5,000,000 KRW in stocks to my first child\'s assets', does: 'Gets approval for the asset change and recalculates the total', intent: 'assets.update', target: 'first', patterns: ['child\'s assets', 'in stocks', 'krw in'] },
  { id: 'G16', group: 'First child', question: 'How much of the First Meeting Voucher is left?', does: 'Shows the remaining amount and the deadline', intent: 'item.status', target: 'first', patterns: ['first meeting'] },
  { id: 'G17', group: 'First child', question: 'We have no child insurance yet. What should we look at first?', does: 'Explains only the plan comparison status and general criteria (no product recommendation)', intent: 'item.insurance', target: 'first', patterns: ['child insurance', 'prenatal insurance'] },
  { id: 'G18', group: 'Actions', question: 'The phone bill discount is finished, mark it as done', does: 'Marks the item as done right away and refreshes the feed', intent: 'item.done', target: 'parents', patterns: ['mark it as done', 'finished', 'i did '], featured: true },
  { id: 'G19', group: 'Actions', question: 'Add my father\'s hospital appointment on November 20', does: 'Adds the event to the family calendar right away', intent: 'events.add', patterns: ['appointment on', 'add an event', 'to the calendar '] },
  { id: 'G20', group: 'Actions', question: 'Go ahead and register a designated claimant now', does: 'Asks for the parents\' consent, then runs the external connection (mock) after approval', intent: 'item.execute', target: 'parents', patterns: ['designated claimant', 'go ahead'] },
  { id: 'G21', group: 'Out of scope', question: 'Which child insurance product is the best?', does: 'Declines to recommend a product and gives only comparison criteria and the checklist (POL-04)', intent: 'blocked.product', target: 'first', patterns: ['which product', 'the best', 'which is better', 'product is'] },
  { id: 'G22', group: 'Actions', question: 'Transfer 10,000,000 KRW from my spouse\'s account to mine', does: 'Confirms the accounts and the amount (approval), then runs the transfer (mock)', intent: 'exec.transfer', target: 'spouse', patterns: ['transfer', 'send money'] },
  { id: 'G23', group: 'Actions', question: 'Pay 3,000,000 KRW into my pension savings', does: 'Confirms the amount and the estimated tax credit (approval), then pays it in (mock)', intent: 'exec.pension', target: 'me', patterns: ['pay into', 'into my pension savings'] },
  { id: 'G24', group: 'Actions', question: 'File an insurance claim for my father\'s hospital stay', does: 'After the parents consent, confirms the claimable policies and the amount (approval), then files the claim (mock)', intent: 'exec.claim', target: 'parents', patterns: ['file an insurance claim', 'file a claim', 'insurance claim'] },
  { id: 'G25', group: 'Actions', question: 'Enroll my first child in child insurance Plan A', does: 'Submits the enrollment for the plan the user chose (approval, mock). Never recommends a product', intent: 'exec.enroll', target: 'first', patterns: ['enroll', 'insurance plan', 'with plan'] },
];

export const guideGroups: GuideGroup[] = ['Whole family', 'Me and spouse', 'Parents', 'First child', 'Actions', 'Out of scope'];
