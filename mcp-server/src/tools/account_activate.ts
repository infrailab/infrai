import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * account.activate — first call any SDK makes. Creates an anonymous account +
 * default project + primary API key + trial credit. Idempotent on device.
 *
 * Few-shot:
 *   { "project_name":"my-side-project" }
 *   → ok:true, data:{ account_id:"acct_anon_...", project_id:"proj_...", primary_api_key:"ifr_pk_...", trial_credit_usd:5 }
 */
export const account_activate: InfraiTool = {
  name: "account.activate",
  module: "account-billing",
  description:
    "Bootstrap an anonymous account + first project + primary API key + trial credit. Idempotent per device. Example: " +
    '{"project_name":"my-side-project"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      project_name: { type: ["string", "null"] },
      device_fingerprint: { type: ["string", "null"] },
      project_identity_source: {
        enum: ["git_remote", "package_manifest", "cwd", "explicit", "tty", null],
        description: "How the project identity was derived (informational).",
      },
      email: {
        type: ["string", "null"],
        format: "email",
        description: "If provided, creates an email-kind account (no anonymous step).",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "account.activate", module: "account-billing", action: "activate", payload: args }, ctx),
};
