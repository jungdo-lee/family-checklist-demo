import { guide } from '../guide';

export interface IntentResult { id: string; label: string; guideId?: string; confidence: number; target?: string }

export function classifyIntent(text: string): IntentResult {
  const t = text.toLowerCase().replace(/\s+/g, ' ');
  let best: { entry: (typeof guide)[number]; score: number } | null = null;
  for (const entry of guide) {
    let score = 0;
    for (const p of entry.patterns) if (t.includes(p)) score += p.length;
    if (score > 0 && (!best || score > best.score)) best = { entry, score };
  }
  if (best) {
    return { id: best.entry.intent, label: best.entry.does, guideId: best.entry.id, confidence: Math.min(0.98, 0.6 + best.score / 20), target: best.entry.target };
  }
  return { id: 'general', label: 'Not in the guide, left to the LLM', confidence: 0.4 };
}
