/**
 * _spec.ts — SSOT schema loader.
 *
 * Every MCP tool's input schema comes from infrai-spec/schemas/<module>/<Type>.json.
 * No hand-written input shapes. If the SSOT moves, this is the only file that
 * needs to learn the new path.
 *
 * Resolution order (first hit wins):
 *   1. INFRAI_SPEC_ROOT env (canonical; points at infrai-spec/, we append schemas/)
 *   2. INFRAI_SPEC_DIR env override (legacy; points directly at schemas/)
 *   3. ../../../infrai-spec/schemas   (workspace layout — this repo)
 *   4. node_modules/@infrai/spec/schemas (when published)
 *
 * $ref resolution is intentionally shallow: we load the file's own JSON and rewrite
 * any "./Sibling.json" $ref to point at the absolute file path on disk so that
 * downstream JSON-Schema validators (ajv) can resolve them at runtime without
 * needing a network. Cross-module $ref (../kernel/X.json) is also rewritten.
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function resolveSpecRoot(): string {
  // Canonical (R10-A): INFRAI_SPEC_ROOT points at infrai-spec/; schemas live under it.
  const specRoot = process.env.INFRAI_SPEC_ROOT;
  if (specRoot) {
    const schemas = join(specRoot, "schemas");
    if (existsSync(schemas)) return schemas;
    if (existsSync(specRoot)) return specRoot; // already a schemas dir
  }

  // Legacy alias: INFRAI_SPEC_DIR points directly at schemas/.
  const fromEnv = process.env.INFRAI_SPEC_DIR;
  if (fromEnv && existsSync(fromEnv)) return fromEnv;

  // workspace layout: integrations/mcp-server/src/_spec.ts -> ../../../infrai-spec/schemas
  const workspace = resolve(__dirname, "..", "..", "..", "infrai-spec", "schemas");
  if (existsSync(workspace)) return workspace;

  // dist/_spec.js -> ../../../infrai-spec/schemas
  const distLayout = resolve(__dirname, "..", "..", "..", "infrai-spec", "schemas");
  if (existsSync(distLayout)) return distLayout;

  throw new Error(
    `[infrai-spec] cannot locate schemas/. Set INFRAI_SPEC_DIR. tried=${workspace}`
  );
}

export const SPEC_ROOT = resolveSpecRoot();

export type SchemaRef = {
  /** e.g. "ai-runtime" */
  module: string;
  /** e.g. "ChatRequest" (without .json) */
  name: string;
};

const cache = new Map<string, object>();

/**
 * Load a SSOT JSON Schema by (module, name).
 *
 * Returns a fresh deep-cloned object on each call so callers can safely mutate
 * (e.g. ajv adds $id, MCP server may inject `title`).
 */
export function loadSchema(ref: SchemaRef): Record<string, unknown> {
  const key = `${ref.module}/${ref.name}`;
  if (!cache.has(key)) {
    const path = join(SPEC_ROOT, ref.module, `${ref.name}.json`);
    if (!existsSync(path)) {
      throw new Error(`[infrai-spec] missing ${key} at ${path}`);
    }
    const raw = JSON.parse(readFileSync(path, "utf-8"));
    cache.set(key, raw);
  }
  return JSON.parse(JSON.stringify(cache.get(key))) as Record<string, unknown>;
}

/**
 * MCP `inputSchema` builder: strips $schema/$id (MCP clients don't need them),
 * inlines the SSOT body, optionally narrows / extends.
 */
export function inputSchemaFrom(
  ref: SchemaRef,
  opts?: { stripRefs?: boolean; overrides?: Record<string, unknown> }
): Record<string, unknown> {
  const s = loadSchema(ref);
  delete s.$schema;
  delete s.$id;
  // Most callers don't want SSOT $ref leaking into MCP — by default replace
  // any "$ref" with a permissive `{}` so the MCP host treats it as opaque.
  if (opts?.stripRefs !== false) {
    stripRefs(s);
  }
  if (opts?.overrides) {
    Object.assign(s, opts.overrides);
  }
  return s;
}

function stripRefs(node: unknown): void {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    node.forEach(stripRefs);
    return;
  }
  const obj = node as Record<string, unknown>;
  if (typeof obj.$ref === "string") {
    // Replace the $ref with a fully permissive placeholder. We intentionally
    // do NOT pin `type: "object"` here: many SSOT $refs point at enum/scalar
    // types (e.g. VideoQuality, VideoAspectRatio) and carry a sibling
    // `default` (a string). Forcing `type:object` would make ajv's
    // `useDefaults` inject a string that then fails the object type check.
    // Leaving the node typeless keeps it opaque to the MCP host while still
    // accepting whatever the control plane re-validates.
    delete obj.$ref;
    return;
  }
  for (const k of Object.keys(obj)) {
    stripRefs(obj[k]);
  }
}
