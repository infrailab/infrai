import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * alert.create — register an alert rule (filter + threshold + notify channels).
 *
 * Few-shot:
 *   { "name":"checkout 5xx spike", "filter":{"tags.service":"checkout"},
 *     "threshold":{"type":"count","operator":"gt","value":50,"window":"5m"},
 *     "notify":["slack:#oncall","email:ops@acme.com"],
 *     "severity":"critical", "cooldown_seconds":600, "enabled":true }
 *   → ok:true, data:{ alert_id:"alert_..." }
 */
export const alert_create: InfraiTool = {
  name: "alert.create",
  module: "observability",
  description:
    "Create an alert rule combining a filter DSL predicate + threshold + multi-channel notify (Slack / email / webhook / PagerDuty). Example: " +
    '{"name":"checkout 5xx spike","filter":{"tags.service":"checkout"},"threshold":{"type":"count","operator":"gt","value":50,"window":"5m"},"notify":["slack:#oncall"],"severity":"critical","cooldown_seconds":600,"enabled":true}.',
  inputSchema: inputSchemaFrom(
    { module: "observability", name: "Alert" },
    {
      overrides: {
        required: ["name", "filter", "threshold", "notify", "severity", "enabled", "cooldown_seconds"],
        description: "Subset of Alert the client supplies; server fills alert_id / created_at.",
      },
    }
  ),
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "alert/create", payload: args }, ctx),
};
