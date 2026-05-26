/**
 * discover.ts — the `infrai.discover` meta-tool (LIVE-FIRST, SDK_API §13.5).
 *
 * A capability-introspection facade with two layers:
 *
 *   1. LIVE (dynamic, preferred) — queries the edge meta-endpoints
 *        GET {baseUrl}/v1/discovery            (capability index)
 *        GET {baseUrl}/v1/discovery/{cap}      (per-capability detail)
 *      via the SAME transport tools use (fetch + ctx.baseUrl/apiKey — see
 *      _discovery_live.ts). These carry the CURRENT vendors, availability and
 *      regions, plus a `vendor` param enum overlaid with the vendors usable RIGHT
 *      NOW. A vendor going down is reflected immediately. Result `source:"live"`.
 *
 *   2. STATIC (vendored manifest, fallback only) — when the edge is unreachable
 *      (timeout / connect error / non-2xx / bad body) we serve the vendored SSOT
 *      manifest (src/_discovery/manifest.json). This is the STABLE SHAPE (params
 *      structure, examples, errors, method/path) but its availability/regions are
 *      build-time-frozen and it has NO vendor info — so we label the response
 *      `source:"static-fallback"` with a `note`, and NEVER present its
 *      availability/vendors as current.
 *
 * The live detail omits the parsed examples and (for unpublished capabilities)
 * params; we MERGE the static manifest's examples / errors / params shape onto a
 * live hit so the live response is never poorer than the static one — while the
 * live availability / vendors / regions / vendor-enum always win.
 *
 * Force static: pass `{ offline: true }` to skip the edge entirely (returns
 * `source:"static"`).
 *
 * Args (all optional):
 *   {}                          → full capability list.
 *   { module: "comm-email" }    → same list, filtered to one module.
 *   { capability: "email.send" }→ full detail for one capability.
 *   { offline: true }           → force the static manifest (no edge call).
 *
 * `capability` accepts either a manifest id (e.g. "email.send", "ai.image") or
 * an MCP facade tool name (e.g. "ai.image.generate"); the latter is mapped
 * through the registry's capability link.
 */
import {
  manifest,
  capabilityById,
  examplesFor,
  parseExamplesBag,
  type ManifestCapability,
} from "../_discovery.js";
import {
  fetchLiveIndex,
  fetchLiveDetail,
  type LiveDetail,
  type LiveIndexEntry,
} from "../_discovery_live.js";
import type { InfraiTool, InfraiToolContext } from "./_types.js";

const STATIC_NOTE =
  "edge unreachable — served from the vendored static manifest (stable param " +
  "shape / examples / errors). 'available', 'vendors' and 'regions' are " +
  "build-time defaults, NOT current. Retry for live vendor/availability data.";

const OFFLINE_NOTE =
  "offline mode forced ({ offline:true }) — served from the vendored static " +
  "manifest. 'available'/'vendors'/'regions' are build-time defaults, not live.";

/** Static summary row for the list view (fallback/offline). */
function staticSummaryRow(c: ManifestCapability) {
  return {
    id: c.id,
    module: c.module,
    namespace: c.namespace,
    action: c.action,
    method: c.method,
    path: c.path,
    idempotent: c.idempotent,
    availability: c.availability,
    regions: c.regions,
    summary: c.summary ?? null,
    has_params: !!c.params && Object.keys(c.params).length > 0,
    has_example: !!c.examples && Object.keys(c.examples).length > 0,
  };
}

/** Static full detail for a single capability (fallback/offline). */
function staticDetail(c: ManifestCapability) {
  const examples = examplesFor(c); // parsed json + code snippets, or undefined
  return {
    id: c.id,
    module: c.module,
    namespace: c.namespace,
    action: c.action,
    method: c.method,
    path: c.path,
    idempotent: c.idempotent,
    availability: c.availability,
    regions: c.regions,
    summary: c.summary ?? null,
    // JSON Schema for the input; {} when the capability takes no request body.
    params: c.params ?? {},
    // Raw manifest error over-set for the capability.
    errors: c.errors ?? [],
    // Structured examples (json parsed to object; code samples as strings).
    // `null` (not fabricated) when the capability ships no example.
    examples: examples ?? null,
  };
}

/**
 * Live list row, merged with the static manifest's stable fields (idempotent /
 * action / summary / has_params / has_example) when the static manifest knows
 * the capability. Live availability / vendors / regions always win.
 */
function liveSummaryRow(e: LiveIndexEntry) {
  const c = capabilityById(e.id);
  return {
    id: e.id,
    module: e.module,
    namespace: e.namespace,
    action: c?.action ?? null,
    method: e.method,
    path: e.path,
    idempotent: c?.idempotent ?? null,
    // LIVE dynamic state:
    available: e.available,
    vendors: e.vendors ?? [],
    regions: e.regions ?? [],
    summary: c?.summary ?? null,
    has_params: !!c?.params && Object.keys(c.params).length > 0,
    has_example: !!c?.examples && Object.keys(c.examples).length > 0,
  };
}

/**
 * Live detail merged with the static manifest's stable shape. The edge supplies
 * live availability / vendors / regions and a `params` schema whose `vendor`
 * enum is overlaid with the current vendors. We backfill from the static
 * manifest only what the live payload omits:
 *   - `examples`: parse the live raw bag; if empty, fall back to the static
 *     parsed examples (the live endpoint returns the same raw bag, but be safe).
 *   - `params`: if the live params is empty ({} — capability shape unpublished),
 *     fall back to the static params shape (no live vendor enum to apply there).
 *   - `errors`: if the live errors are empty, fall back to the static error set.
 *   - `summary`: static-only field, surfaced for parity with the static detail.
 */
function liveDetail(d: LiveDetail) {
  const c = capabilityById(d.id);

  let examples = parseExamplesBag(d.examples);
  if (!examples && c) examples = examplesFor(c);

  let params: Record<string, unknown> = d.params ?? {};
  if ((!params || Object.keys(params).length === 0) && c?.params) {
    params = c.params;
  }

  let errors: string[] = Array.isArray(d.errors) ? d.errors : [];
  if (errors.length === 0 && c) errors = c.errors ?? [];

  const out: Record<string, unknown> = {
    id: d.id,
    module: d.module,
    namespace: d.namespace,
    action: d.action ?? c?.action ?? null,
    method: d.method,
    path: d.path,
    idempotent: d.idempotent,
    // LIVE dynamic state:
    available: d.available,
    vendors: d.vendors ?? [],
    regions: d.regions ?? [],
    summary: c?.summary ?? null,
    // Stable shape, with the live `vendor` enum already overlaid by the edge:
    params,
    errors,
    examples: examples ?? null,
    models_tracked: d.models_tracked ?? false,
  };
  if (d.params_note) out.params_note = d.params_note;
  return out;
}

export const infrai_discover: InfraiTool = {
  name: "infrai.discover",
  module: "discovery",
  description:
    "Introspect Infrai capabilities LIVE from the edge (current vendors, " +
    "availability, regions + a params 'vendor' enum of the vendors usable right " +
    "now), falling back to the vendored static manifest (stable shape, labelled " +
    "'static-fallback') when the edge is unreachable. Call with no args to list " +
    "every capability; { capability } for its live detail (params schema, " +
    "examples, errors, vendors, availability); { module } to filter; " +
    "{ offline:true } to force the static manifest. Read-only, no API key needed. " +
    'Example: {"capability":"email.send"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      capability: {
        type: "string",
        description:
          "A manifest capability id (e.g. 'email.send', 'ai.image') or MCP tool " +
          "name (e.g. 'ai.image.generate'). Returns live detail for that one " +
          "capability — current vendors/availability + the params 'vendor' enum.",
      },
      module: {
        type: "string",
        description:
          "Filter the capability list to one module slug (e.g. 'comm-email', 'ai-runtime').",
      },
      offline: {
        type: "boolean",
        description:
          "Force the vendored static manifest and skip the live edge call " +
          "(source:'static'). Default false (live-first).",
      },
    },
    examples: [{ capability: "email.send" }],
  },
  // Resolved lazily so the registry can wire facade-name → capability without a
  // circular import; set just below.
  handler: async () => ({ ok: false, error: notWiredError() }),
};

function notWiredError() {
  return {
    code: "INTERNAL_ERROR",
    http_status: 500,
    message: "infrai.discover handler not wired",
    docs_url: "https://docs.infrailab.com/errors/INTERNAL_ERROR",
    retryable: false,
  };
}

function unknownCapabilityError(capability: string) {
  return {
    ok: false as const,
    error: {
      code: "TOOL_NOT_FOUND",
      http_status: 404,
      message: `unknown capability '${capability}'. Call infrai.discover with no args to list all capabilities.`,
      docs_url: "https://docs.infrailab.com/mcp/discover",
      retryable: false,
    },
  };
}

/** Static-manifest list view (offline / fallback). */
function staticList(moduleFilter: string | undefined, source: string, note: string) {
  const m = manifest();
  let caps = m.capabilities;
  if (moduleFilter) caps = caps.filter((c) => c.module === moduleFilter);
  return {
    ok: true as const,
    data: {
      source,
      note,
      version: m.version,
      regions: m.regions,
      count: caps.length,
      coverage: m.coverage,
      capabilities: caps.map(staticSummaryRow),
    },
  };
}

/** Static-manifest detail view (offline / fallback). Resolves facade names. */
function staticCapabilityDetail(
  capability: string,
  resolveFacade: (toolName: string) => string | undefined,
  source: string,
  note: string
) {
  let cap = capabilityById(capability);
  if (!cap) {
    const mapped = resolveFacade(capability);
    if (mapped) cap = capabilityById(mapped);
  }
  if (!cap) return unknownCapabilityError(capability);
  return { ok: true as const, data: { source, note, capability: staticDetail(cap) } };
}

/**
 * Build the handler. `resolveFacade` maps an MCP facade tool name to its backing
 * manifest capability id (injected by the registry to avoid a circular import).
 *
 * LIVE-FIRST: query the edge; on any failure (timeout / connect / non-2xx / bad
 * body) fall back to the static manifest, clearly labelled. `{ offline:true }`
 * skips the edge entirely.
 */
export function makeDiscoverHandler(
  resolveFacade: (toolName: string) => string | undefined
) {
  return async (args: Record<string, unknown>, ctx?: InfraiToolContext) => {
    const capability = typeof args.capability === "string" ? args.capability : undefined;
    const moduleFilter = typeof args.module === "string" ? args.module : undefined;
    const offline = args.offline === true;

    // No context (shouldn't happen via the transport, but the type allows it)
    // or forced offline → static immediately.
    if (offline || !ctx || !ctx.baseUrl) {
      const src = offline ? "static" : "static-fallback";
      const note = offline ? OFFLINE_NOTE : STATIC_NOTE;
      return capability
        ? staticCapabilityDetail(capability, resolveFacade, src, note)
        : staticList(moduleFilter, src, note);
    }

    // ── DETAIL (single capability) ──────────────────────────────────────────
    if (capability) {
      // Resolve a facade tool name to its manifest capability id before the live
      // call (the edge keys by manifest id, e.g. ai.image not ai.image.generate).
      const liveId = capabilityById(capability) ? capability : resolveFacade(capability) ?? capability;
      const live = await fetchLiveDetail(liveId, ctx);
      if (live.ok) {
        return { ok: true, data: { source: "live", capability: liveDetail(live.value) } };
      }
      // Edge unreachable → static fallback (resolves facade names too).
      return staticCapabilityDetail(capability, resolveFacade, "static-fallback", STATIC_NOTE);
    }

    // ── LIST (index, optionally module-filtered) ────────────────────────────
    const liveIdx = await fetchLiveIndex(ctx);
    if (liveIdx.ok) {
      let caps = liveIdx.value.capabilities;
      if (moduleFilter) caps = caps.filter((c) => c.module === moduleFilter);
      return {
        ok: true,
        data: {
          source: "live",
          version: liveIdx.value.version,
          generated_at: liveIdx.value.generated_at ?? null,
          count: caps.length,
          capabilities: caps.map(liveSummaryRow),
        },
      };
    }
    // Edge unreachable → static fallback.
    return staticList(moduleFilter, "static-fallback", STATIC_NOTE);
  };
}
