import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * queue.publish — enqueue a message. SQS-shaped semantics:
 * standard (at-least-once) OR fifo (exactly-once via deduplication_id).
 *
 * Few-shot:
 *   { "queue":"orders", "payload":{"order_id":"o_123"}, "priority":5 }
 *   → ok:true, data:{ message_id:"qmsg_..." }
 */
export const queue_publish: InfraiTool = {
  name: "queue.publish",
  module: "scheduling",
  description:
    "Publish a JSON message to a queue (standard at-least-once or FIFO exactly-once). Example: " +
    '{"queue":"orders","payload":{"order_id":"o_123"},"priority":5}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["queue", "payload"],
    properties: {
      queue: { type: "string", minLength: 3, maxLength: 80, pattern: "^[a-z0-9._-]+$" },
      payload: { type: "object" },
      headers: { type: ["object", "null"] },
      priority: { type: "integer", minimum: 0, maximum: 10, default: 0 },
      delay_seconds: { type: "integer", minimum: 0, maximum: 900, default: 0 },
      message_group_id: { type: ["string", "null"], description: "FIFO only." },
      deduplication_id: { type: ["string", "null"], description: "FIFO only; 5-min window." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "scheduling.queue.publish", module: "scheduling", action: "queue/publish", payload: args }, ctx),
};
