import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * flag.get_value — typed feature-flag value (string / number / json) with the
 * same evaluation semantics as flag.is_enabled.
 *
 * Few-shot:
 *   { "key":"max_upload_mb", "user_id":"u_42" } → ok:true, data:{ value:50, reason:"rule_match=pro_tier" }
 */
export const flag_get_value: InfraiTool = {
  name: "flag.get_value",
  module: "observability",
  description:
    "Read a typed feature-flag value (string / number / json) with rule + rollout evaluation. Example: " +
    '{"key":"max_upload_mb","user_id":"u_42","default":10}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["key"],
    properties: {
      key: { type: "string", pattern: "^[a-z0-9_.-]{1,128}$" },
      user_id: { type: ["string", "null"] },
      session_id: { type: ["string", "null"] },
      device_id: { type: ["string", "null"] },
      context: { type: ["object", "null"] },
      default: { description: "Fallback if flag is missing. Type-checked against flag.type." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "flag/get_value", payload: args, method: "GET" }, ctx),
};
