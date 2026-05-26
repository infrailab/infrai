# @infrai/mcp-server

Infrai's official **Model Context Protocol** server. Exposes 56 SDK tools spanning all 14 GA modules (AI chat/image/embed/video, email, SMS, scheduling, error/flags, analytics, captcha, PDF, image processing, realtime, storage, billing, public URLs, account) to any MCP-aware AI agent — Claude Desktop, Cursor, Cline, Continue, Windsurf, Aider, custom Anthropic / OpenAI / LangChain agents.

> Companion deliverables: `../claude-skill/` (Claude Code skill) and `../cursor-rules/` (Cursor `.mdc` rules).

---

## TL;DR

```bash
# Claude Desktop / Cline / Aider → stdio
npx @infrai/mcp-server

# Cursor / Windsurf → HTTP transport
npx @infrai/mcp-server --transport http --port 3000

# env required
export INFRAI_API_KEY=ifr_pk_proj_xxxxxxxxxxxxxxxxxxxx
export INFRAI_BASE_URL=https://api.infrailab.com   # optional, this is the default
```

The server **never persists your API key**. It is read from `INFRAI_API_KEY` per process and forwarded as `Authorization: Bearer <key>` to the Infrai control plane on each tool call.

---

## Why MCP?

A single integration unlocks every major AI editor and agent framework:

| Surface             | Transport | How they discover us               |
|---------------------|-----------|------------------------------------|
| Claude Desktop      | stdio     | `~/Library/Application Support/Claude/claude_desktop_config.json` |
| Claude Code         | stdio     | `~/.claude/skills/infrai.md` (companion skill) calls `npx @infrai/mcp-server` |
| Cursor              | http      | `.cursor/mcp.json` → `http://localhost:3000/mcp` |
| Cline / Continue    | stdio     | extension settings → command `npx @infrai/mcp-server` |
| Windsurf            | http      | mcp registry entry |
| Generic LangChain   | http      | `MCPToolkit("http://localhost:3000/mcp")` |

Same 56 tools, same SSOT schemas, same SDK semantics — the MCP server is a thin facade over the same `/v1/<module>/<action>` HTTP endpoints the official Python / TypeScript SDKs hit.

---

## The 56 tools — all 14 GA modules

**Phase-1 core (33):**

| Module | Tools |
|---|---|
| `ai-runtime` (4) | `ai.chat`, `ai.chat_stream`, `ai.image.generate`, `ai.embed.create` |
| `comm-email` (4) | `email.send`, `email.status`, `email.template.create`, `email.suppression.check` |
| `scheduling: cron` (3) | `cron.schedule`, `cron.list`, `cron.trigger` |
| `scheduling: queue` (4) | `queue.publish`, `queue.subscribe`, `queue.stats`, `queue.dlq_requeue` |
| `scheduling: webhook` (3) | `webhook.endpoint.create`, `webhook.send`, `webhook.verify` |
| `observability: flag` (4) | `flag.is_enabled`, `flag.get_value`, `flag.create`, `flag.rollout` |
| `observability: error+alert` (4) | `error.capture`, `error.search`, `error.groups`, `alert.create` |
| `public-url` (3) | `public_url.enable`, `public_url.upload`, `public_url.domain.add` |
| `account-billing` (4) | `account.activate`, `account.whoami`, `account.topup`, `account.byok.configure` |

**Phase-2 GA extension (23) — the remaining 9 of 14 GA modules:**

| Module | Tools |
|---|---|
| `ai-video` (2) | `ai.video.generate`, `ai.video.status` |
| `sms` (2) | `sms.send`, `sms.status` |
| `analytics` (2) | `analytics.track`, `analytics.query.events` |
| `captcha` (2) | `captcha.verify`, `captcha.create_widget` |
| `pdf` (3) | `pdf.generate_from_html`, `pdf.parse`, `pdf.ocr` |
| `image-process` (3) | `image_process.resize`, `image_process.watermark`, `image_process.pipeline` |
| `realtime` (3) | `realtime.publish`, `realtime.token.issue`, `realtime.channel.create` |
| `storage` (3) | `storage.put_url`, `storage.get_url`, `storage.list` |
| `billing` (3) | `billing.customer.create`, `billing.charge.create`, `billing.subscription.create` |

Every input schema is generated from a single source of truth — no hand-drift possible. Every error code passed through comes straight from the canonical error registry — no MCP-side translation.

---

## Discovery: structured examples + the `infrai.discover` meta-tool

Beyond the 56 business tools, the server advertises one **meta-tool** —
`infrai.discover` — for AI clients that want to introspect capabilities on
demand (params / examples / errors / routing) without reading every tool's
schema. It reads the SSOT **discovery manifest**
(`infrai-spec/discovery/manifest.json`, vendored into the package so it ships in
`dist/`) and requires no API key (no network call).

```jsonc
// list every capability (id / module / method / path / region / availability)
infrai.discover {}

// filter to one module
infrai.discover { "module": "comm-email" }

// full detail for one capability — params schema, examples, errors, summary
infrai.discover { "capability": "email.send" }
// → { ok:true, data:{ capability:{
//      id:"email.send", method:"POST", path:"/v1/email/send", idempotent:true,
//      params:{ type:"object", required:["to"], properties:{…} },
//      examples:{ json:{ to:"alice@example.com", subject:"Welcome", html:"<p>Hi!</p>" }, … },
//      errors:["INVALID_RECIPIENT","SUPPRESSED_RECIPIENT", …] } } }
```

`capability` accepts either a manifest id (`email.send`, `ai.image`) or an MCP
facade tool name (`ai.image.generate`, `image_process.resize`); the latter is
mapped to its backing gateway capability.

In addition, each business tool whose capability has a sample payload carries a
**structured example** sourced from the manifest (never hand-written). Because
the MCP `tools/list` schema is fixed by the protocol, the example rides in a
protocol-legal place: the tool's `inputSchema.examples` array (valid JSON Schema
2020-12; the MCP SDK passes extra top-level schema keys through verbatim). Only
the capabilities that actually ship an example get one — the rest omit the field
honestly rather than fabricate a payload.

> Re-sync the vendored manifest after the SSOT regenerates it — see
> `src/_discovery/RESYNC.md`.

---

## When to call MCP vs. SDK directly

| Situation                                   | Recommendation                                       |
|---------------------------------------------|------------------------------------------------------|
| Inside a Claude Code / Cursor session       | **MCP tool** — agent already knows the schema        |
| Inside production app code                  | **SDK** (`from infrai import infra`) — fewer hops    |
| One-off CLI command                         | Either                                               |
| Streaming required                          | **SDK** (`stream=True`) — MCP returns final result   |
| Long-running consumer (queue subscribe)     | **SDK** generator — MCP is one-shot                  |

The companion `../claude-skill/infrai.md` teaches Claude Code to make this trade-off.

---

## Configuration recipes

### Claude Desktop

```json
{
  "mcpServers": {
    "infrai": {
      "command": "npx",
      "args": ["-y", "@infrai/mcp-server"],
      "env": {
        "INFRAI_API_KEY": "ifr_pk_proj_..."
      }
    }
  }
}
```

### Cursor

```json
{
  "mcpServers": {
    "infrai": {
      "url": "http://localhost:3000/mcp",
      "env": { "INFRAI_API_KEY": "ifr_pk_proj_..." }
    }
  }
}
```

Then `npx @infrai/mcp-server --transport http --port 3000` in a terminal.

---

## Development

```bash
npm install
npm run build      # tsc → dist/
npm test           # vitest: registry + schema validation
npm run start:stdio
npm run start:http
```

Workspace expects `infrai-spec/schemas/` at `../../infrai-spec/schemas` (auto-detected). Override with `INFRAI_SPEC_DIR`.

---

## Security

- **No persistence**: API key is process-scoped.
- **No telemetry**: this server does not phone home; only the upstream Infrai backend sees traffic.
- **No hard-coded endpoints**: `INFRAI_BASE_URL` env required for self-hosted / staging.
- **BYOK keys**: never returned in responses; `account.byok.configure` is the only path in and store-only.
