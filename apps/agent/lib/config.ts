// Deployment addresses come only from environment variables. Without them, local development addresses are used
export const AGENT_URL = process.env.NEXT_PUBLIC_AGENT_URL ?? 'http://localhost:3100';
export const CHECKLIST_URL = process.env.NEXT_PUBLIC_CHECKLIST_URL ?? 'http://localhost:5173';
