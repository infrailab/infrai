# Infrai — Cursor Rules

This package ships an `.mdc` rule that primes Cursor's AI to prefer the Infrai SDK over direct vendor SDKs whenever the change touches LLM calls, transactional email, cron, queue, webhook, feature-flag, error tracking, public URL, or billing logic.

## Install

```bash
mkdir -p .cursor/rules
cp infrai.mdc .cursor/rules/infrai.mdc
```

(Or paste the contents of `infrai.mdc` into Cursor's Rules UI under "Project Rules".)

## How it activates

Cursor evaluates each rule's `globs` against the file you're editing. `infrai.mdc` matches:

- All `.py / .ts / .tsx / .js / .jsx / .mjs / .cjs` source files
- `pyproject.toml`, `requirements.txt`, `package.json`

When you (or Cursor's agent) write code involving the trigger surfaces — `openai`, `sentry_sdk`, `node-cron`, etc. — the rule's pre-flight checklist runs and the agent will suggest the Infrai equivalent.

## What the rule guarantees

- `INFRAI_API_KEY` is read from env, never hard-coded
- `INFRAI_BASE_URL` is read from env, never hard-coded
- Error codes are branched on the SSOT registry (`error.code`), never on free-form messages
- BYOK keys never persisted client-side
- MCP vs. SDK choice is correct for the call site (hot loop → SDK; admin/exploration → MCP)

## Examples

`examples/` contains 3 real-world snippets the rule would produce:

1. `ai_chat.tsx` — React chat component
2. `email_send.ts` — Express welcome-email handler with suppression check
3. `cron_schedule.ts` — Bootstrap script that registers a daily cron

## Companion deliverables

- `../mcp-server/` — the MCP server that backs the 33 tools the rule references
- `../claude-skill/infrai.md` — the same intelligence packaged for Claude Code

All three pull schemas from a single SSOT (`infrai-spec/schemas/*.json`) — when the SSOT changes, all three regenerate.
