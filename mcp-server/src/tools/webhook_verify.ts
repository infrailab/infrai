import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * webhook.verify — server-side signature verification. Avoid hand-rolled HMAC
 * (constant-time compare, header-name quirks, base64 vs hex).
 *
 * Few-shot:
 *   { "endpoint_id":"ep_...", "signature":"sha256=ab12...", "body":"raw-body-string" }
 *   → ok:true, data:{ valid:true, source_type:"stripe" }
 */
export const webhook_verify: InfraiTool = {
  name: "webhook.verify",
  module: "scheduling",
  description:
    "Verify an inbound webhook signature against a stored endpoint's secret (Stripe / GitHub / Twilio / generic HMAC). " +
    "Constant-time compare. Example: " +
    '{"endpoint_id":"ep_...","signature":"sha256=ab12...","body":"raw-body"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["endpoint_id", "signature", "body"],
    properties: {
      endpoint_id: { type: "string", pattern: "^ep_[A-Za-z0-9]{20,}$" },
      signature: { type: "string" },
      body: { type: "string", description: "Raw request body as received." },
      headers: { type: ["object", "null"], description: "All headers (some sources require timestamp header)." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "webhook/verify", payload: args }, ctx),
};
