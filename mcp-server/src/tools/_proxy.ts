/**
 * _proxy.ts — thin HTTP proxy to the Infrai control plane.
 *
 * Every MCP tool handler is a JSON-in / JSON-out forwarder. The on-wire URL is
 * resolved from the SSOT route table (infrai-spec/gateway/routes.json) by
 * `capability`, NOT hand-rolled as `/v1/{module}/{action}` — this is the
 * DRIFT-MCP-PATH fix (MCP_E2E_REPORT §4): canonical business-namespace paths
 * (`/v1/ai/chat`) identical to the 5 SDKs.
 *
 *   args  ──► {method} {baseUrl}{routes.json[capability].path}  ──► Infrai
 *                       Authorization: Bearer <apiKey>
 *
 * The MCP server itself owns NO business logic — Infrai backend handles
 * routing, failover, billing, etc.
 *
 * Errors from upstream Infrai are passed through verbatim (`error.code` is the
 * SSOT code; mcp-server never invents codes — see Strategy §2.5).
 */
import type { InfraiToolContext, InfraiToolResult } from "./_types.js";
import { resolveRoute, hasRoute, type RouteDef } from "../routes.js";

export type ProxyRequest = {
  /**
   * Canonical capability key into infrai-spec/gateway/routes.json,
   * e.g. "ai.chat", "email.send". When set, method + path come from the SSOT
   * route table (the canonical, cross-SDK path). Preferred form.
   */
  capability?: string;
  /** Path params for capabilities whose canonical path has `{id}` segments. */
  pathParams?: Record<string, string>;
  /**
   * Legacy module slug, e.g. "ai-runtime". Only used to build the URL when
   * `capability` is absent OR has no canonical route in routes.json (a handful
   * of MCP-only tools — flag/queue/webhook/alert/etc. — have no GA REST route).
   */
  module?: string;
  /** Legacy action slug, e.g. "chat", "send". */
  action?: string;
  /** Validated input payload. */
  payload: Record<string, unknown>;
  /** HTTP verb. Defaults to POST (or the route's method when capability is set). */
  method?: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
};

const USER_AGENT = "@infrai/mcp-server/0.1.0";

/**
 * Resolve the on-wire {method, path}. Prefers the SSOT canonical route by
 * capability; falls back to the legacy `/v1/{module}/{action}` only when the
 * capability has no canonical route (MCP-only surface).
 */
function resolveWire(req: ProxyRequest): {
  method: RouteDef["method"];
  path: string;
} {
  if (req.capability && hasRoute(req.capability)) {
    const r = resolveRoute(req.capability, req.pathParams);
    return { method: r.method, path: r.path };
  }
  const method = req.method ?? "POST";
  const path = `/v1/${req.module ?? "unknown"}/${req.action ?? ""}`.replace(
    /\/$/,
    ""
  );
  return { method, path };
}

export async function callInfrai(
  req: ProxyRequest,
  ctx: InfraiToolContext
): Promise<InfraiToolResult> {
  const wire = resolveWire(req);
  const url = `${ctx.baseUrl.replace(/\/$/, "")}${wire.path}`;
  const method = wire.method;
  const headers: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept: "application/json",
  };
  if (method !== "GET") headers["Content-Type"] = "application/json";
  if (ctx.apiKey) headers["Authorization"] = `Bearer ${ctx.apiKey}`;
  if (ctx.requestId) headers["X-Infrai-Request-Id"] = ctx.requestId;

  let resp: Response;
  try {
    resp = await fetch(url, {
      method,
      headers,
      body: method === "GET" ? undefined : JSON.stringify(req.payload),
    });
  } catch (e: unknown) {
    // Network / DNS / connect failure — surface as VENDOR_DOWN-shaped error.
    const msg = e instanceof Error ? e.message : String(e);
    return {
      ok: false,
      error: {
        code: "TRANSPORT_ERROR",
        http_status: 503,
        message: `transport failed: ${msg}`,
        docs_url: "https://docs.infrailab.com/errors/TRANSPORT_ERROR",
        retryable: true,
      },
    };
  }

  let body: unknown;
  try {
    body = await resp.json();
  } catch {
    return {
      ok: false,
      error: {
        code: "INVALID_RESPONSE",
        http_status: resp.status,
        message: "upstream returned non-JSON",
        docs_url: "https://docs.infrailab.com/errors/INVALID_RESPONSE",
        retryable: false,
      },
    };
  }

  // Result envelope follows Conventions §2.1: { ok, data?, error? }
  if (body && typeof body === "object" && "ok" in body) {
    return body as InfraiToolResult;
  }

  // Non-Result-shaped HTTP error → wrap.
  if (!resp.ok) {
    const err = (body ?? {}) as Record<string, unknown>;
    return {
      ok: false,
      error: {
        code: (err.code as string) ?? `HTTP_${resp.status}`,
        http_status: resp.status,
        message: (err.message as string) ?? resp.statusText,
        docs_url:
          (err.docs_url as string) ??
          `https://docs.infrailab.com/errors/HTTP_${resp.status}`,
        retryable: resp.status >= 500,
      },
    };
  }

  // 2xx with non-Result body → wrap as ok-shaped.
  return { ok: true, data: body };
}
