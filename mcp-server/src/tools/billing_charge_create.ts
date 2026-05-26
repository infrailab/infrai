import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * billing.charge.create — charge a customer. Idempotent on idempotency_key.
 * Set capture=false for an auth-only hold.
 *
 * Few-shot:
 *   { "customer_id":"cus_42", "amount":1999, "currency":"usd", "description":"Pro plan" }
 *   → ok:true, data:{ charge_id:"ch_...", state:"succeeded", captured:true }
 */
export const billing_charge_create: InfraiTool = {
  name: "billing.charge.create",
  module: "billing",
  description:
    "Charge a customer a fixed amount (minor units) in a currency, idempotently. capture=false for an auth-only hold. Example: " +
    '{"customer_id":"cus_42","amount":1999,"currency":"usd","description":"Pro plan"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["customer_id", "amount", "currency"],
    properties: {
      customer_id: { type: "string" },
      amount: { type: "integer", minimum: 1, description: "Amount in minor units (e.g. cents)." },
      currency: { type: "string", description: "ISO 4217 lowercase, e.g. usd." },
      description: { type: ["string", "null"] },
      capture: { type: "boolean", default: true },
      statement_descriptor: { type: ["string", "null"] },
      idempotency_key: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "billing.charge.create", module: "billing", action: "charge/create", payload: args }, ctx),
};
