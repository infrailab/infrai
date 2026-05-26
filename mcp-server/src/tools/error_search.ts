import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * error.search — query captured events by filter DSL.
 *
 * Few-shot:
 *   { "filter":{"level":"error","tags.service":"checkout"}, "since":"24h", "limit":50 }
 *   → ok:true, data:{ events:[...], total_count:142 }
 */
export const error_search: InfraiTool = {
  name: "error.search",
  module: "observability",
  description:
    "Search captured error events with the observability filter DSL. Example: " +
    '{"filter":{"level":"error","tags.service":"checkout"},"since":"24h","limit":50}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      filter: { type: ["object", "null"] },
      since: { type: "string", default: "24h", description: "Relative duration or ISO timestamp." },
      until: { type: ["string", "null"] },
      limit: { type: "integer", minimum: 1, maximum: 500, default: 50 },
      cursor: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "observability", action: "error/search", payload: args }, ctx),
};
