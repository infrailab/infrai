/**
 * transport.ts — wires the tool registry into the MCP SDK.
 *
 * Two transports supported:
 *   - stdio  : Claude Desktop, Cline, Continue, Aider (default for `npx @infrai/mcp-server`)
 *   - http   : Cursor (sse / streamable-http), Windsurf — pass `--transport http --port N`
 *
 * MCP SDK exposes `Server` (low-level) and request schemas in
 * @modelcontextprotocol/sdk. We register two handlers:
 *   - tools/list  → ALL_TOOLS metadata
 *   - tools/call  → look up tool by name, validate args via ajv, dispatch handler
 */
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import Ajv from "ajv";
import addFormats from "ajv-formats";

import { ALL_TOOLS, getTool, toolNames } from "./tools/_registry.js";
import type { InfraiToolContext } from "./tools/_types.js";

export type TransportMode = "stdio" | "http";

export type ServerOptions = {
  transport: TransportMode;
  port?: number;
  baseUrl: string;
  apiKey?: string;
};

const ajv = new Ajv({ allErrors: true, strict: false, useDefaults: true });
addFormats(ajv);

// Pre-compile every tool's input schema at boot so handler dispatch is O(1).
const validators = new Map<string, ReturnType<typeof ajv.compile>>();
for (const t of ALL_TOOLS) {
  try {
    validators.set(t.name, ajv.compile(t.inputSchema));
  } catch (e) {
    throw new Error(`[infrai-mcp] failed to compile schema for tool '${t.name}': ${(e as Error).message}`);
  }
}

export function buildServer(opts: ServerOptions): Server {
  const server = new Server(
    { name: "@infrai/mcp-server", version: "0.1.0" },
    { capabilities: { tools: {} } }
  );

  // tools/list — advertise all 33 tools.
  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: ALL_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  }));

  // tools/call — validate args, dispatch handler, return Result envelope.
  server.setRequestHandler(CallToolRequestSchema, async (req) => {
    const { name, arguments: args = {} } = req.params;
    const tool = getTool(name);
    if (!tool) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: JSON.stringify({
              ok: false,
              error: {
                code: "TOOL_NOT_FOUND",
                http_status: 404,
                message: `unknown tool '${name}'. Known: ${toolNames().join(", ")}`,
                docs_url: "https://docs.infrailab.com/mcp/tools",
                retryable: false,
              },
            }),
          },
        ],
      };
    }

    const validate = validators.get(tool.name)!;
    if (!validate(args)) {
      return {
        isError: true,
        content: [
          {
            type: "text",
            text: JSON.stringify({
              ok: false,
              error: {
                code: "INVALID_ARGUMENT",
                http_status: 400,
                message: `schema validation failed: ${ajv.errorsText(validate.errors)}`,
                docs_url: "https://docs.infrailab.com/errors/INVALID_ARGUMENT",
                retryable: false,
              },
            }),
          },
        ],
      };
    }

    const ctx: InfraiToolContext = {
      apiKey: opts.apiKey,
      baseUrl: opts.baseUrl,
    };

    let result;
    try {
      result = await tool.handler(args as Record<string, unknown>, ctx);
    } catch (e) {
      result = {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          http_status: 500,
          message: e instanceof Error ? e.message : String(e),
          docs_url: "https://docs.infrailab.com/errors/INTERNAL_ERROR",
          retryable: true,
        },
      };
    }

    return {
      isError: !result.ok,
      content: [{ type: "text", text: JSON.stringify(result) }],
    };
  });

  return server;
}

export async function runStdio(opts: ServerOptions): Promise<void> {
  const server = buildServer(opts);
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

/**
 * Minimal HTTP transport for Cursor / Cline.
 *
 * We implement a JSON-RPC-over-HTTP shape (POST /mcp) instead of pulling in the
 * SDK's streamable-http transport — it keeps this file dependency-light and
 * matches what cursor.directory + smithery.ai expect. The MCP SDK Server
 * exposes a low-level request handler we can drive directly.
 */
export async function runHttp(opts: ServerOptions): Promise<void> {
  const { createServer } = await import("node:http");
  const server = buildServer(opts);
  // dispatch helper: routes a JSON-RPC request directly into MCP Server
  // handlers via the public protocol interface.
  const dispatch = async (req: { method: string; params?: unknown; id?: unknown }) => {
    // The Server class exposes private handlers — but we can replay them via
    // the same schemas it registered.
    if (req.method === "tools/list") {
      return {
        jsonrpc: "2.0",
        id: req.id,
        result: {
          tools: ALL_TOOLS.map((t) => ({
            name: t.name,
            description: t.description,
            inputSchema: t.inputSchema,
          })),
        },
      };
    }
    if (req.method === "tools/call") {
      const params = (req.params ?? {}) as { name: string; arguments?: Record<string, unknown> };
      const tool = getTool(params.name);
      if (!tool) {
        return {
          jsonrpc: "2.0",
          id: req.id,
          error: { code: -32601, message: `unknown tool '${params.name}'` },
        };
      }
      const args = params.arguments ?? {};
      const validate = validators.get(tool.name)!;
      if (!validate(args)) {
        return {
          jsonrpc: "2.0",
          id: req.id,
          result: {
            isError: true,
            content: [
              {
                type: "text",
                text: JSON.stringify({
                  ok: false,
                  error: {
                    code: "INVALID_ARGUMENT",
                    http_status: 400,
                    message: ajv.errorsText(validate.errors),
                    docs_url: "https://docs.infrailab.com/errors/INVALID_ARGUMENT",
                  },
                }),
              },
            ],
          },
        };
      }
      const ctx: InfraiToolContext = { apiKey: opts.apiKey, baseUrl: opts.baseUrl };
      const result = await tool.handler(args, ctx);
      return {
        jsonrpc: "2.0",
        id: req.id,
        result: {
          isError: !result.ok,
          content: [{ type: "text", text: JSON.stringify(result) }],
        },
      };
    }
    return {
      jsonrpc: "2.0",
      id: req.id,
      error: { code: -32601, message: `method not found: ${req.method}` },
    };
  };

  // silence "unused server var" — kept for future SDK alignment
  void server;

  const port = opts.port ?? 3000;
  const httpServer = createServer(async (req, res) => {
    if (req.method === "GET" && (req.url === "/" || req.url === "/health")) {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          name: "@infrai/mcp-server",
          version: "0.1.0",
          tools_count: ALL_TOOLS.length,
          transport: "http",
        })
      );
      return;
    }
    if (req.method !== "POST" || req.url !== "/mcp") {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "POST /mcp expected" }));
      return;
    }

    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", async () => {
      try {
        const parsed = JSON.parse(body);
        const out = await dispatch(parsed);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(out));
      } catch (e) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            jsonrpc: "2.0",
            error: { code: -32700, message: e instanceof Error ? e.message : "parse error" },
          })
        );
      }
    });
  });

  await new Promise<void>((resolve) => {
    httpServer.listen(port, () => {
      // eslint-disable-next-line no-console
      console.error(`[infrai-mcp] http transport listening on :${port}`);
      resolve();
    });
  });
}
