import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * flag.rollout — atomically bump rollout percentage / variants on an existing flag.
 *
 * Few-shot:
 *   { "key":"new_checkout", "rollout":{ "percentage":25, "salt":"v1", "sticky_unit":"user_id" } }
 *   → ok:true, data:{ key:"new_checkout", version:7 }
 */
export const flag_rollout: InfraiTool = {
  name: "flag.rollout",
  module: "observability",
  description:
    "Update rollout percentage / variants / sticky unit on an existing flag (optimistic-lock via version). Example: " +
    '{"key":"new_checkout","rollout":{"percentage":25,"salt":"v1","sticky_unit":"user_id"}}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["key", "rollout"],
    properties: {
      key: { type: "string", pattern: "^[a-z0-9_.-]{1,128}$" },
      rollout: inputSchemaFrom({ module: "observability", name: "RolloutConfig" }),
      expected_version: {
        type: ["integer", "null"],
        minimum: 1,
        description: "Optional optimistic-lock check; server returns FLAG_VERSION_CONFLICT on mismatch.",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "flag/rollout", payload: args }, ctx),
};
