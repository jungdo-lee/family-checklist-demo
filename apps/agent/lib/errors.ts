// Turns raw server and network errors into sentences for the customer. The raw text shows only in the operator view
export function friendlyError(raw: string): string {
  if (raw.startsWith('Could not find the request to approve')) return raw;
  if (/ANTHROPIC_API_KEY|API key/i.test(raw)) return 'The assistant cannot answer right now because of a service setup problem. Please tell the administrator.';
  if (/too many requests|\b(429|529)\b|overloaded/i.test(raw)) return 'Too many requests. Please try again in a moment.';
  return 'The connection is having trouble. Please try again.';
}
