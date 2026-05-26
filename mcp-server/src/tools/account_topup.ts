import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * account.topup — start a payment session (Stripe / WeChat Pay / Alipay / wire).
 * Returns a checkout URL the user opens in browser.
 *
 * Few-shot:
 *   { "amount":50, "currency":"USD", "payment_method":"stripe" }
 *   → ok:true, data:{ session_id:"topup_sess_...", checkout_url:"https://checkout.stripe.com/..." }
 */
export const account_topup: InfraiTool = {
  name: "account.topup",
  module: "account-billing",
  description:
    "Start a wallet top-up session. Returns a hosted checkout URL the user opens in a browser. Supports Stripe / WeChat Pay / Alipay / wire. Example: " +
    '{"amount":50,"currency":"USD","payment_method":"stripe"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["amount", "currency", "payment_method"],
    properties: {
      amount: { type: "number", minimum: 0.5 },
      currency: { enum: ["USD", "CNY"] },
      payment_method: { enum: ["stripe", "wechat_pay", "alipay", "wire"] },
      autorecharge: {
        type: ["object", "null"],
        description: "Optional config to enable auto-topup when balance falls below threshold.",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "account.topup", module: "account-billing", action: "topup", payload: args }, ctx),
};
