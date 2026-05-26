#!/usr/bin/env node
/**
 * @infrai/mcp-server — entry point.
 *
 * Usage:
 *   npx @infrai/mcp-server                          # stdio (Claude Desktop / Cline)
 *   npx @infrai/mcp-server --transport http --port 3000   # Cursor / Windsurf
 *
 * Env:
 *   INFRAI_API_KEY    : project API key (ifr_pk_proj_...). Forwarded as Bearer.
 *   INFRAI_BASE_URL   : control-plane URL. Default https://api.infrailab.com
 *   INFRAI_SPEC_DIR   : (dev) path to infrai-spec/schemas (auto-detected in workspace)
 *
 * NEVER hard-code endpoints or API keys in this file. See Strategy §禁止.
 */
import { runStdio, runHttp, type ServerOptions } from "./transport.js";

function parseArgs(argv: string[]): { transport: "stdio" | "http"; port?: number } {
  let transport: "stdio" | "http" = "stdio";
  let port: number | undefined;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--transport") transport = argv[++i] as "stdio" | "http";
    else if (a === "stdio") transport = "stdio";
    else if (a === "http") transport = "http";
    else if (a === "--port") port = Number(argv[++i]);
  }
  return { transport, port };
}

async function main() {
  const { transport, port } = parseArgs(process.argv.slice(2));
  const opts: ServerOptions = {
    transport,
    port,
    apiKey: process.env.INFRAI_API_KEY,
    baseUrl: process.env.INFRAI_BASE_URL ?? "https://api.infrailab.com",
  };

  if (!opts.apiKey && transport === "stdio") {
    // Don't print to stdout (it's the MCP channel) — stderr only.
    // eslint-disable-next-line no-console
    console.error(
      "[infrai-mcp] warning: INFRAI_API_KEY not set; tool calls will hit 401. " +
        "Run `infra activate` to bootstrap, then export INFRAI_API_KEY=ifr_pk_proj_..."
    );
  }

  if (transport === "http") await runHttp(opts);
  else await runStdio(opts);
}

main().catch((e) => {
  // eslint-disable-next-line no-console
  console.error("[infrai-mcp] fatal:", e);
  process.exit(1);
});
