import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * billing.customer.create — create a customer in the configured billing vendor
 * (Stripe / Paddle / ...). Returns a vendor-agnostic Customer.
 *
 * Few-shot:
 *   { "email":"alice@example.com", "name":"Alice" }
 *   → ok:true, data:{ customer_id:"cus_...", email:"alice@example.com" }
 */
export const billing_customer_create: InfraiTool = {
  name: "billing.customer.create",
  module: "billing",
  description:
    "Create a billing customer (Stripe / Paddle / Lemon Squeezy) and return a vendor-agnostic Customer record. Example: " +
    '{"email":"alice@example.com","name":"Alice"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["email"],
    properties: {
      email: { type: "string", format: "email" },
      name: { type: ["string", "null"] },
      metadata: { type: ["object", "null"], additionalProperties: true },
      vendor: { type: ["string", "null"] },
      mode: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "billing", action: "customer/create", payload: args }, ctx),
};
