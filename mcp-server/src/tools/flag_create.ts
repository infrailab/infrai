import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * flag.create — register a new feature flag with type + default + optional rules.
 *
 * Few-shot:
 *   { "key":"new_checkout", "type":"bool", "default_value":false, "description":"new checkout UX" }
 *   → ok:true, data:{ key:"new_checkout", version:1, ... }
 */
export const flag_create: InfraiTool = {
  name: "flag.create",
  module: "observability",
  description:
    "Create a new feature flag (type + default + optional rules + optional initial rollout). Example: " +
    '{"key":"new_checkout","type":"bool","default_value":false,"description":"new checkout UX"}.',
  inputSchema: inputSchemaFrom(
    { module: "observability", name: "Flag" },
    {
      overrides: {
        required: ["key", "type", "default_value"],
        description: "Subset of Flag the client supplies; server fills version / created_at / updated_at.",
      },
    }
  ),
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "flag/create", payload: args }, ctx),
};
