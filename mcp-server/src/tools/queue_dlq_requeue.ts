import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * queue.dlq_requeue — move messages out of the DLQ back to the live queue
 * after you've patched the bug.
 *
 * Few-shot:
 *   { "queue":"orders", "max_messages":100 }
 *   → ok:true, data:{ requeued_count:42 }
 */
export const queue_dlq_requeue: InfraiTool = {
  name: "queue.dlq_requeue",
  module: "scheduling",
  description:
    "Re-queue up to N messages from the dead-letter queue back to the source queue. Example: " +
    '{"queue":"orders","max_messages":100}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["queue"],
    properties: {
      queue: { type: "string" },
      max_messages: { type: "integer", minimum: 1, maximum: 10000, default: 100 },
      filter: {
        type: ["object", "null"],
        description: "Optional predicate; only matching messages get re-queued.",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "queue/dlq_requeue", payload: args }, ctx),
};
