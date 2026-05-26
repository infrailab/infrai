import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * email.suppression.check — is this address currently suppressed (bounce /
 * complaint / unsubscribe)?
 *
 * Few-shot:
 *   { "email":"bob@example.com" } → ok:true, data:{ suppressed:true, reason:"hard_bounce", since:"..." }
 */
export const email_suppression_check: InfraiTool = {
  name: "email.suppression.check",
  module: "comm-email",
  description:
    "Check if an address is on the account's suppression list (avoid reputation damage from sending to known-bad addresses). " +
    'Example: {"email":"bob@example.com"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["email"],
    properties: {
      email: { type: "string", format: "email" },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "comm-email", action: "suppression/check", payload: args, method: "GET" }, ctx),
};
