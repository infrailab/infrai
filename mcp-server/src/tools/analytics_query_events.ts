import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * analytics.query.events — query raw events in a time window with optional
 * property filter. Cursor-paginated.
 *
 * Few-shot:
 *   { "since":"2026-05-01T00:00:00Z", "until":"2026-05-25T00:00:00Z", "filter":{ "event":"checkout_completed" }, "limit":1000 }
 *   → ok:true, data:{ events:[...], next_cursor:null }
 */
export const analytics_query_events: InfraiTool = {
  name: "analytics.query.events",
  module: "analytics",
  description:
    "Query product analytics events over a time window with an optional property filter; cursor-paginated. Example: " +
    '{"since":"2026-05-01T00:00:00Z","until":"2026-05-25T00:00:00Z","filter":{"event":"checkout_completed"},"limit":1000}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["since", "until"],
    properties: {
      since: { type: "string", format: "date-time" },
      until: { type: "string", format: "date-time" },
      filter: { type: ["object", "null"], additionalProperties: true },
      limit: { type: "integer", minimum: 1, maximum: 10000, default: 1000 },
      cursor: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "analytics", action: "query/events", payload: args }, ctx),
};
