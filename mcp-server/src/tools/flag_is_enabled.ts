import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * flag.is_enabled — boolean feature-flag check with rollout / sticky-bucket
 * evaluation. Sub-10ms p99 via in-process cache on the SDK side; via HTTP from
 * MCP it's a single round-trip (~30-80ms LAN).
 *
 * Few-shot:
 *   { "key":"new_checkout", "user_id":"u_42" } → ok:true, data:{ enabled:true, reason:"rollout_bucket=37" }
 */
export const flag_is_enabled: InfraiTool = {
  name: "flag.is_enabled",
  module: "observability",
  description:
    "Check if a boolean feature flag is enabled for a given evaluation context. Sticky-bucket / percentage rollout / rule predicates supported. Example: " +
    '{"key":"new_checkout","user_id":"u_42","context":{"plan":"pro"}}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["key"],
    properties: {
      key: { type: "string", pattern: "^[a-z0-9_.-]{1,128}$" },
      user_id: { type: ["string", "null"] },
      session_id: { type: ["string", "null"] },
      device_id: { type: ["string", "null"] },
      context: { type: ["object", "null"], description: "Free-form attributes (plan, region, etc.)." },
      default: { type: "boolean", default: false, description: "Fallback if flag is missing / disabled." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "flag/is_enabled", payload: args, method: "GET" }, ctx),
};
