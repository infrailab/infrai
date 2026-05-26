/**
 * routes.ts — SSOT gateway route loader.
 *
 * The canonical capability -> {method, path} table lives in
 * infrai-spec/gateway/routes.json (generated; DO NOT EDIT there). Every Infrai
 * client (5 SDKs + this MCP server) imports it so the on-wire URL is identical
 * across languages. This resolves DRIFT-MCP-PATH (MCP_E2E_REPORT §4): the proxy
 * MUST build URLs from this table, NOT from a hand-rolled `/v1/{module}/{action}`.
 *
 * Resolution order mirrors _spec.ts:
 *   1. INFRAI_SPEC_ROOT env (points at infrai-spec/, we append gateway/routes.json)
 *   2. ../../../infrai-spec/gateway/routes.json (workspace layout)
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export type RouteDef = {
  method: "GET" | "POST" | "PATCH" | "DELETE" | "PUT";
  path: string;
  idempotent: boolean;
  module: string;
  path_params?: string[];
};

type RouteTable = {
  name: string;
  version: string;
  base_path: string;
  wire_contract: Record<string, unknown>;
  routes: Record<string, RouteDef>;
};

function resolveRoutesFile(): string {
  const specRoot = process.env.INFRAI_SPEC_ROOT;
  if (specRoot) {
    const f = join(specRoot, "gateway", "routes.json");
    if (existsSync(f)) return f;
  }
  // workspace: integrations/mcp-server/{src,dist}/routes.* -> ../../../infrai-spec/gateway/routes.json
  const workspace = resolve(
    __dirname,
    "..",
    "..",
    "..",
    "infrai-spec",
    "gateway",
    "routes.json"
  );
  if (existsSync(workspace)) return workspace;
  throw new Error(
    `[infrai-spec] cannot locate gateway/routes.json. Set INFRAI_SPEC_ROOT. tried=${workspace}`
  );
}

let _table: RouteTable | null = null;

export function routeTable(): RouteTable {
  if (_table === null) {
    _table = JSON.parse(readFileSync(resolveRoutesFile(), "utf-8")) as RouteTable;
  }
  return _table;
}

/** wire_contract subset emitted from contract.yaml (auth/body/idempotency/...). */
export function wireContract(): Record<string, unknown> {
  return routeTable().wire_contract;
}

export class UnknownCapabilityError extends Error {
  constructor(capability: string) {
    super(`[infrai-spec] no canonical route for capability "${capability}"`);
    this.name = "UnknownCapabilityError";
  }
}

/**
 * Resolve a capability (e.g. "ai.chat") to its canonical method + path.
 * Substitutes `{id}`-style path params from `pathParams`.
 * Throws UnknownCapabilityError if the capability is not in routes.json.
 */
export function resolveRoute(
  capability: string,
  pathParams?: Record<string, string>
): { method: RouteDef["method"]; path: string; idempotent: boolean } {
  const def = routeTable().routes[capability];
  if (!def) throw new UnknownCapabilityError(capability);
  let path = def.path;
  for (const p of def.path_params ?? []) {
    const v = pathParams?.[p];
    if (v === undefined || v === "") {
      throw new Error(
        `[infrai-spec] capability "${capability}" requires path param "${p}"`
      );
    }
    path = path.replace(`{${p}}`, encodeURIComponent(v));
  }
  return { method: def.method, path, idempotent: def.idempotent };
}

/** True when routes.json defines a canonical route for this capability. */
export function hasRoute(capability: string): boolean {
  return capability in routeTable().routes;
}
