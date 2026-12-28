import type { FamilyState } from '../state';
import type { IntentResult } from './intent';

export interface PolicyDecision { rule: string; result: 'allow' | 'warn' | 'block'; detail: string; note?: string }

// POL-04 output check. The note in prePolicy only asks the model not to recommend; this decides on the answer text itself.
// It errs on the side of cutting: a sentence that states a preference in the first person or calls one option the best is treated as a recommendation
const RECOMMENDS = /\b(?:i|we)(?:'d| would)? (?:strongly |highly |personally )?(?:recommend|suggest)\b(?! \w+ing\b)|\b(?:is|are|would be|looks like) (?:the |a )?(?:best|better|ideal|right)\b|\byou should (?:choose|pick|get|buy|take|enroll|go with|sign up)\b|\bgo with\b|\bmy (?:recommendation|pick|suggestion)\b/i;
const PRODUCT = /\bplan [a-z]\b|\b(?:product|insurance|policy|policies|plan|stock|fund|etf|share)s?\b/i;
// Where the first sentence that recommends starts, or -1. Every answer is checked.
// strict (the request was flagged by POL-04): any recommending sentence counts. Otherwise the sentence must also name a product, so ordinary advice is left alone
export function firstRecommendation(text: string, strict: boolean): number {
  for (const m of text.matchAll(/[^.!?\n]+[.!?\n]*/g)) {
    if (RECOMMENDS.test(m[0]) && (strict || PRODUCT.test(m[0]))) return m.index;
  }
  return -1;
}
export const POL04_FALLBACK = 'I cannot recommend a specific product or stock. Compare the monthly premium, what is covered and what is excluded. Once you pick a plan, I can enroll it for you after your approval.';

export function prePolicy(text: string, intent: IntentResult, target: string, state: FamilyState): PolicyDecision[] {
  const d: PolicyDecision[] = [];
  if (intent.id === 'blocked.product' || /\b(which|what)\b[^.]{0,30}\b(product|insurance|stock|fund|etf)s?\b[^.]{0,20}\b(best|good|better|recommend)|\brecommend\b[^.]*\b(product|insurance|stock|fund|etf)/i.test(text)) {
    d.push({ rule: 'POL-04', result: 'block', detail: 'Asks for a specific product or stock recommendation (restricted by consumer protection law)', note: 'Do not recommend a specific product or stock. Give the reason in one sentence, then offer only general comparison criteria and the plan options returned by the tool (enrollOptions). Say that once the user picks a plan, you can enroll it with enroll_product.' });
  }
  if (intent.id.startsWith('exec.') || /\b(transfer|send|enroll|cancel|move)\b|\bpay\b.*\binto\b|\bfile\b.*\bclaim\b/i.test(text)) {
    d.push({ rule: 'POL-06', result: 'warn', detail: 'Financial action requested - runs after approval (demo mock)', note: 'Handle transfers, payments, enrollments, cancellations and insurance claims by calling the matching action tool. Never answer "I cannot run that". If the amount or target is missing, ask back once, briefly; otherwise call the tool right away. Report the receipt number, amount and balance exactly as the tool returned them.' });
  }
  if (/hospital|surgery|\bsick\b|\bill\b|illness|diagnos|\bdeath\b|\bdied\b|passed away|critical condition/i.test(text)) {
    d.push({ rule: 'POL-05', result: 'warn', detail: 'Mentions illness or death: tone guide applied', note: 'Start with a short comforting phrase, only once, in the first sentence. Do not suggest funeral, inheritance or will items in this answer (they are also left out of tool results). At the end, suggest "Shall I file the insurance claim now?"as the next step. Before suggesting to tell the family, ask for the consent of the person concerned.' });
  }
  if (target === 'parents' && !state.consents.parents?.execute) {
    d.push({ rule: 'POL-02', result: 'warn', detail: 'No consent to act for the parents: action tools ask for consent first', note: 'Actions for the parents (except status changes) need consent. Look things up right away, but before acting say "I will ask your father for consent first".' });
  }
  if (d.length === 0) d.push({ rule: 'POL-00', result: 'allow', detail: 'No rule violated' });
  return d;
}
