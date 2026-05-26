import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * queue.stats — instant snapshot of depth, throughput, age. Useful for ops
 * dashboards / alerting.
 *
 * Few-shot:
 *   { "queue":"orders" } → ok:true, data:{ available_count:42, in_flight_count:3, dlq_count:0, ... }
 */
export const queue_stats: InfraiTool = {
  name: "queue.stats",
  module: "scheduling",
  description:
    "Get real-time depth + throughput + oldest-message age for a queue. Example: " +
    '{"queue":"orders"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["queue"],
    properties: {
      queue: { type: "string" },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "queue/stats", payload: args, method: "GET" }, ctx),
};
