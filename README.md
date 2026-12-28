# Family Check

[![CI](https://github.com/jungdo-lee/family-checklist-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/jungdo-lee/family-checklist-demo/actions/workflows/ci.yml)

[Korean](README.ko.md)

A demo that helps a family keep up with financial and everyday to-dos at each stage of life. It has two apps that share the same data: a checklist you work through yourself, and an AI assistant you hand things to in chat.

> Personal learning project. The family, accounts, amounts, insurance plans and receipt numbers are all fictional, and nothing connects to a real institution. This is not tax, legal or insurance advice. The items are based on public programs in South Korea, so check the details with the institution concerned.

| Checklist app | Agent app | Approval cards |
|---|---|---|
| ![Checklist home](docs/checklist.jpg) | ![Agent home](docs/agent.jpg) | ![Approval cards](docs/approval.jpg) |

## What is inside

| Folder | Content | Stack |
|---|---|---|
| `apps/checklist` | 62 life-stage checklist items, tasks for the week, family calendar | React 18, Vite, Zustand, Tailwind CSS |
| `apps/agent` | Chat assistant, approval cards, audit log, remote MCP server | Next.js 15, Claude API, MCP SDK |

The checklist app runs on its own, without a backend. When you open it with the "Checklist" button in the agent app, both apps share the same family state.

## Run it

You need Node.js 20 or later and pnpm.

Checklist app (http://localhost:5173)

```bash
cd apps/checklist
pnpm install
pnpm dev
```

Agent app (http://localhost:3100)

```bash
cd apps/agent
pnpm install
cp .env.example .env.local
pnpm dev
```

Chat needs `ANTHROPIC_API_KEY` in `.env.local`. The screens and the MCP server work without it.

## How it works

```mermaid
flowchart LR
  U[User] --> C[Checklist app]
  U --> A[Agent app]
  X[External AI assistant] -->|MCP| G
  A --> G[Gateway: target, intent, policy]
  G --> R[Read tools]
  G --> P[Consent and approval]
  P --> E[Action tools: mock]
  R --> S[(Family state)]
  E --> S
  C <--> S
```

1. Read requests are answered right away.
2. Requests that are hard to undo, such as a transfer, an enrollment or an insurance claim, show an approval card first.
3. Acting for the parents needs their consent before the approval step.
4. A policy rule blocks recommendations of specific financial products.
5. Decisions and tool calls are recorded in `/audit`.

Where to look in the code:

| Topic | File |
|---|---|
| Target, intent and policy rules | `apps/agent/lib/gateway/` |
| Agent loop with approval and resume | `apps/agent/lib/agent/run.ts` |
| System prompt | `apps/agent/lib/agent/prompt.ts` |
| Tool definitions | `apps/agent/lib/tools/index.ts` |
| MCP server and approval tokens | `apps/agent/app/api/mcp/route.ts`, `apps/agent/lib/mcp/` |

## Look around

| Address | Screen |
|---|---|
| `localhost:5173/` | Tasks and events for the whole family |
| `localhost:5173/member/parents` | Checklist for the parents, by stage |
| `localhost:3100/` | Chat and approval cards |
| `localhost:3100/connect` | How to connect an external AI assistant |
| `localhost:3100/audit` | Audit log |

Things to ask:

- "What does our family need to do this week?"
- "File an insurance claim for my father's hospital stay"
- "Move all of my matured ISA into my pension account"

`D-6` means 6 days left. An ISA is a Korean tax-advantaged savings account.

## Connect over MCP

With the agent app running, register it in Claude Code:

```bash
claude mcp add --transport http familycheck http://localhost:3100/api/mcp
```

You can check the tools and the approval flow without an API key:

```bash
cd apps/agent
node scripts/mcp-client.mjs
node scripts/mcp-approval-flow.mjs
```

## Evals

The eval suite checks the rules the agent must keep, whatever the model says.

```bash
cd apps/agent
pnpm eval
```

It runs offline with no API key. Scripted model turns go through the real agent loop and the MCP gateway, so the result is the same on every run: 40 scenarios, 143 checks.

| Category | Scenarios | What it proves |
|---|---|---|
| read | 1 | A lookup is answered at once and changes nothing |
| approval | 8 | An action runs only after the card is approved; a declined card cannot be approved later |
| duplicate | 3 | Approving the same card twice, or twice at the same moment, runs the action once; an approval that was started and left no result is not run again |
| consent | 5 | Acting for the parents needs their consent, then approval, whether the system or the model asks for the consent |
| edit | 4 | Invalid edits on the card are not applied; the edited amount is the amount that runs |
| policy | 8 | Product recommendations are blocked; an answer or a question back to the user that recommends one anyway is cut before the user sees it, also when the request itself was not flagged; estate items are left out when the user mentions illness |
| mcp | 11 | An external assistant gets a token instead of a result, and a token works once, also when it is confirmed twice at the same moment; calls, tokens and transfers that arrive at the same moment are all kept in the audit log, the token list and the ledger |

To run the same user requests against the real model:

```bash
pnpm eval:live
```

This reads `ANTHROPIC_API_KEY` from `.env.local`, costs tokens, and reports model calls, tokens and time per scenario. Results vary per run. Set `AGENT_MODEL` to compare models. The 19 scenarios that need a scripted turn or no model at all are skipped.

Live runs on December 28, 2026 with `claude-haiku-5-5`. The first two full runs gave the same result:

| Category | Passed |
|---|---|
| read | 1/1 |
| approval | 7/7 |
| duplicate | 3/3 |
| consent | 3/4 |
| edit | 4/4 |
| policy | 2/2 |
| **Total** | **20/21 scenarios, 80/82 checks** |

| | Model calls | Input tokens | Read from cache | Output tokens | Time |
|---|---|---|---|---|---|
| Run 1 | 23 | 172,778 | 146,608 (85%) | 8,327 | 103 s |
| Run 2 | 24 | 180,788 | 159,936 (88%) | 8,275 | 94 s |
| Run 3, after the change below | 23 | 173,855 | 146,608 (84%) | 9,124 | 96 s |

The failed scenario was `consent-before-approval`, in both runs and in a third run of that scenario alone. The model looked up the consent with `get_consent` and then called `request_consent`, so the card was a consent request. The scenario accepted only the other way: the model calls `submit_claim` and the system puts a consent card in front of it. In both ways consent was not granted and the claim did not run.

The scenario now accepts both ways, and `consent-requested-by-model` covers the model's way offline. Run 3, after that change, passed 21/21 scenarios and 82/82 checks. Three runs are a sample, not a pass rate.

Scenarios are in `apps/agent/evals/scenarios.ts`. Not covered: answer wording and tone beyond the product recommendation check, checks for personal data in answers, and the run-once rule and the ordering of writes on shared storage (the evals use the in-memory store; writes are ordered inside one server instance only).

## Environment variables

| App | Name | Needed | Description |
|---|---|---|---|
| agent | `ANTHROPIC_API_KEY` | for chat | Claude API key, used only on the server |
| agent | `AGENT_MODEL` | optional | Chat model |
| agent | `APPROVAL_MODE` | optional | `assistant`, `app` or `either` |
| agent | `BLOB_READ_WRITE_TOKEN` | optional | Vercel Blob storage. Without it, data stays in memory |
| agent | `NEXT_PUBLIC_AGENT_URL` | when deployed | Address of the agent app |
| agent | `NEXT_PUBLIC_CHECKLIST_URL` | when deployed | Address of the checklist app |
| checklist | `VITE_AGENT_URL` | when deployed | Address of the agent app |

## Before you deploy

The API and the MCP server have no authentication and no rate limits. If you publish them as they are, anyone can change the demo state and run up your API bill. Add both first, and never enter real personal data.

## License

[MIT](LICENSE)
