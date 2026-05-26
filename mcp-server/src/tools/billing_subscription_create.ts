import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * billing.subscription.create — subscribe a customer to a plan, with optional
 * trial. Returns a vendor-agnostic Subscription.
 *
 * Few-shot:
 *   { "customer_id":"cus_42", "plan_id":"plan_pro", "trial_days":14 }
 *   → ok:true, data:{ subscription_id:"sub_...", state:"trialing" }
 */
export const billing_subscription_create: InfraiTool = {
  name: "billing.subscription.create",
  module: "billing",
  description:
    "Subscribe a customer to a recurring plan with an optional trial period. Example: " +
    '{"customer_id":"cus_42","plan_id":"plan_pro","trial_days":14}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["customer_id", "plan_id"],
    properties: {
      customer_id: { type: "string" },
      plan_id: { type: "string" },
      trial_days: { type: "integer", minimum: 0, default: 0 },
      metadata: { type: ["object", "null"], additionalProperties: true },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "billing", action: "subscription/create", payload: args }, ctx),
};
