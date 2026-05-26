/**
 * _discovery_live.ts — the LIVE (dynamic) discovery layer (SDK_API §13.5).
 *
 * The edge serves two read-only, public meta-endpoints (like /openapi.json — no
 * key required, no wallet, no idempotency):
 *
 *   GET {baseUrl}/v1/discovery
 *     → { version, generated_at,
 *         capabilities: [ { id, module, namespace, method, path,
 *                           available, regions, vendors } ] }
 *
 *   GET {baseUrl}/v1/discovery/{capability}
 *     → { id, module, namespace, action, method, path, idempotent,
 *         available, vendors, regions,
 *         params (JSON Schema; `vendor.enum` overlaid with the CURRENT vendors),
 *         errors, examples, models_tracked, params_note? }
 *
 * These carry the CURRENT vendors / availability / regions — the data the
 * vendored static manifest cannot (it freezes availability at build time and
 * has no vendor info). The `infrai.discover` meta-tool queries these FIRST and
 * only falls back to the static manifest when the edge is unreachable.
 *
 * Transport reuse: we issue the GET with the platform `fetch` (the SAME client
 * `_proxy.ts` uses — no new HTTP dependency) against `ctx.baseUrl`, forwarding
 * `ctx.apiKey` as a Bearer when present (the endpoint is public, but the edge
 * accepts the key). A SHORT timeout (AbortController) keeps the static fallback
 * snappy when the edge is down. Both the bare body and an `{ ok, data }`
 * envelope are accepted (the endpoint is bare today; the envelope form is
 * handled defensively).
 */
import type { InfraiToolContext } from "./tools/_types.js";

/** Default live-fetch timeout (ms). Short so fallback to static is snappy. */
export const LIVE_DISCOVERY_TIMEOUT_MS = 2500;

const USER_AGENT = "@infrai/mcp-server/0.1.0";

/** One capability row from the live index (`GET /v1/discovery`). */
export type LiveIndexEntry = {
  id: string;
  module: string;
  namespace: string;
  method: string;
  path: string;
  available: boolean;
  regions: string[];
  vendors: string[];
};

/** The live index payload. */
export type LiveIndex = {
  version: string;
  generated_at?: string;
  capabilities: LiveIndexEntry[];
};

/** The live per-capability detail (`GET /v1/discovery/{capability}`). */
export type LiveDetail = {
  id: string;
  module: string;
  namespace: string;
  action?: string;
  method: string;
  path: string;
  idempotent: boolean;
  available: boolean;
  vendors: string[];
  regions: string[];
  /** JSON Schema with a LIVE `vendor` enum overlaid (or {} when unpublished). */
  params: Record<string, unknown>;
  errors: string[];
  /** Raw manifest example bag keyed by language (string values), possibly {}. */
  examples: Record<string, unknown>;
  models_tracked: boolean;
  params_note?: string;
};

/** Outcome of a live fetch: either the parsed payload or a reason it failed. */
export type LiveResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

/**
 * Unwrap a discovery response body. The edge returns the payload BARE today;
 * we also accept an `{ ok, data }` envelope defensively. An `{ ok:false }`
 * envelope (or a missing `data`) is treated as a failure so the caller falls
 * back to static.
 */
function unwrap(body: unknown): { ok: true; value: unknown } | { ok: false; reason: string } {
  if (body && typeof body === "object" && "ok" in body) {
    const env = body as { ok: unknown; data?: unknown; error?: { message?: string } };
    if (env.ok === false) {
      return { ok: false, reason: env.error?.message ?? "edge returned ok:false" };
    }
    if ("data" in env && env.data && typeof env.data === "object") {
      return { ok: true, value: env.data };
    }
    // ok:true but no data object — treat the whole body as the payload.
    return { ok: true, value: body };
  }
  if (body && typeof body === "object") return { ok: true, value: body };
  return { ok: false, reason: "edge returned non-object body" };
}

/**
 * GET a discovery path from the edge with a short timeout. Returns the unwrapped
 * JSON on a 2xx, or a failure reason on timeout / connect error / non-2xx /
 * non-JSON / `{ok:false}` envelope — every one of which triggers static
 * fallback in the caller.
 */
async function getDiscovery(
  path: string,
  ctx: InfraiToolContext,
  timeoutMs: number
): Promise<{ ok: true; value: unknown } | { ok: false; reason: string }> {
  const url = `${ctx.baseUrl.replace(/\/$/, "")}${path}`;
  const headers: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept: "application/json",
  };
  if (ctx.apiKey) headers["Authorization"] = `Bearer ${ctx.apiKey}`;
  if (ctx.requestId) headers["X-Infrai-Request-Id"] = ctx.requestId;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let resp: Response;
  try {
    resp = await fetch(url, { method: "GET", headers, signal: controller.signal });
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    const isAbort = e instanceof Error && e.name === "AbortError";
    return { ok: false, reason: isAbort ? `edge timed out after ${timeoutMs}ms` : `edge unreachable: ${msg}` };
  } finally {
    clearTimeout(timer);
  }

  let body: unknown;
  try {
    body = await resp.json();
  } catch {
    return { ok: false, reason: `edge returned non-JSON (HTTP ${resp.status})` };
  }
  if (!resp.ok) {
    // Includes the 404 error envelope from the detail endpoint for an unknown
    // capability — surfaced as a failure reason; the caller decides whether to
    // serve a static hit or a TOOL_NOT_FOUND.
    const err = (unwrap(body) as { ok: false; reason?: string }).reason;
    return { ok: false, reason: `edge HTTP ${resp.status}${err ? `: ${err}` : ""}` };
  }
  return unwrap(body);
}

/** Fetch the live capability index. */
export async function fetchLiveIndex(
  ctx: InfraiToolContext,
  timeoutMs: number = LIVE_DISCOVERY_TIMEOUT_MS
): Promise<LiveResult<LiveIndex>> {
  const res = await getDiscovery("/v1/discovery", ctx, timeoutMs);
  if (!res.ok) return res;
  const v = res.value as Partial<LiveIndex>;
  if (!Array.isArray(v.capabilities)) {
    return { ok: false, reason: "live index missing capabilities[]" };
  }
  return {
    ok: true,
    value: {
      version: typeof v.version === "string" ? v.version : "v1",
      generated_at: typeof v.generated_at === "string" ? v.generated_at : undefined,
      capabilities: v.capabilities as LiveIndexEntry[],
    },
  };
}

/** Fetch the live detail for one capability id (URL-encoded). */
export async function fetchLiveDetail(
  capability: string,
  ctx: InfraiToolContext,
  timeoutMs: number = LIVE_DISCOVERY_TIMEOUT_MS
): Promise<LiveResult<LiveDetail>> {
  const res = await getDiscovery(
    `/v1/discovery/${encodeURIComponent(capability)}`,
    ctx,
    timeoutMs
  );
  if (!res.ok) return res;
  const v = res.value as Partial<LiveDetail>;
  if (typeof v.id !== "string") {
    return { ok: false, reason: "live detail missing id" };
  }
  return { ok: true, value: v as LiveDetail };
}
