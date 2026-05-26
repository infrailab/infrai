import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * queue.subscribe — register a webhook-style HTTP subscriber for a queue.
 * (For long-running local consumers use the SDK's `infra.queue.subscribe(...)`
 *  generator — MCP tools are synchronous one-shot calls.)
 *
 * Few-shot:
 *   { "queue":"orders", "forward_to":"https://api.acme.com/order-handler" }
 *   → ok:true, data:{ subscription_id:"sub_..." }
 */
export const queue_subscribe: InfraiTool = {
  name: "queue.subscribe",
  module: "scheduling",
  description:
    "Register a webhook subscriber that POSTs each message to a URL with HMAC signature. " +
    "For long-running in-process consumers, use the SDK directly. Example: " +
    '{"queue":"orders","forward_to":"https://api.acme.com/order-handler","concurrency":4}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["queue", "forward_to"],
    properties: {
      queue: { type: "string" },
      forward_to: { type: "string", format: "uri" },
      concurrency: { type: "integer", minimum: 1, maximum: 64, default: 4 },
      max_retries: { type: "integer", minimum: 0, maximum: 20, default: 5 },
      dead_letter_queue: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "queue/subscribe", payload: args }, ctx),
};
