import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * analytics.track — record a single product event for a distinct_id.
 * Idempotent on idempotency_key. Use analytics.batch for >1 event.
 *
 * Few-shot:
 *   { "event":"checkout_completed", "distinct_id":"user_42", "properties":{ "amount":19.99 } }
 *   → ok:true, data:{ accepted:true }
 */
export const analytics_track: InfraiTool = {
  name: "analytics.track",
  module: "analytics",
  description:
    "Track a product analytics event (PostHog / Mixpanel / self-hosted ClickHouse backend) for a distinct_id. " +
    "Idempotent and queryable via analytics.query.events. Example: " +
    '{"event":"checkout_completed","distinct_id":"user_42","properties":{"amount":19.99}}.',
  inputSchema: inputSchemaFrom({ module: "analytics", name: "TrackEvent" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "analytics.track", module: "analytics", action: "track", payload: args }, ctx),
};
