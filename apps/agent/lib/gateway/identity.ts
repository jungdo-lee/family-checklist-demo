export const REQUESTER = 'me';

const TARGET_RULES: [RegExp, string][] = [
  [/\b(parents?|father|mother|dad|mom|mum)\b/i, 'parents'],
  [/\b(first child|child|kid|son|daughter|baby)\b/i, 'first'],
  [/\b(spouse|wife|husband|partner|jiwoo)\b/i, 'spouse'],
  [/\b(our family|whole family|family)\b/i, 'family'],
];

export function detectTarget(text: string, chip: string): string {
  for (const [re, id] of TARGET_RULES) if (re.test(text)) return id;
  return chip;
}

export const MEMBER_LABEL: Record<string, string> = { me: 'Me (Kim Minjun)', spouse: 'Spouse (Park Jiwoo)', parents: 'Parents (Father, Mother)', first: 'First child (Kim Haram)', family: 'Whole family' };
