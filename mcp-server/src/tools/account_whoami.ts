import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * account.whoami — identity / tier / balance / KYC snapshot for the calling key.
 *
 * Few-shot:
 *   {} → ok:true, data:{ account_id:"acct_email_...", tier:"pro", email_verified:true, byok_trial_active:false, ... }
 */
export const account_whoami: InfraiTool = {
  name: "account.whoami",
  module: "account-billing",
  description:
    "Get the calling key's account identity, tier, KYC status, and project linkage. Empty body. Example: " +
    "{}.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {},
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "account.whoami", module: "account-billing", action: "whoami", payload: args, method: "GET" }, ctx),
};
