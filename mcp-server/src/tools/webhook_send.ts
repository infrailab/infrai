import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * webhook.send — outbound delivery with HMAC signature, exponential retry, DLQ.
 * Use this instead of fetch+retry handwritten code; Infrai owns observability.
 *
 * Few-shot:
 *   { "url":"https://api.acme.com/hook", "payload":{"event":"order.created"} }
 *   → ok:true, data:{ delivery_id:"whd_...", attempt:1, status:"queued" }
 */
export const webhook_send: InfraiTool = {
  name: "webhook.send",
  module: "scheduling",
  description:
    "Outbound webhook delivery with HMAC signature, exponential retry up to 24h, and dashboard observability. Example: " +
    '{"url":"https://api.acme.com/hook","payload":{"event":"order.created","order_id":"o_1"},"signing_secret_id":"whsec_..."}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["url", "payload"],
    properties: {
      url: { type: "string", format: "uri" },
      payload: { type: "object" },
      headers: { type: ["object", "null"] },
      method: { enum: ["POST", "PUT", "PATCH"], default: "POST" },
      signing_secret_id: { type: ["string", "null"] },
      max_retries: { type: "integer", minimum: 0, maximum: 20, default: 8 },
      timeout_seconds: { type: "integer", minimum: 1, maximum: 60, default: 15 },
      idempotency_key: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "webhook/send", payload: args }, ctx),
};
