import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * account.byok.configure — store / rotate a Bring-Your-Own-Key for a vendor.
 * Key is encrypted at rest; only fingerprint surfaces in responses.
 *
 * Few-shot:
 *   { "provider":"openai", "module":"ai-runtime", "api_key":"sk-..." }
 *   → ok:true, data:{ byok_id:"byok_...", status:"active", connectivity_ok:true }
 *
 * SECURITY: API key never logged; passed through encrypted channel; rotate by re-calling.
 */
export const account_byok_configure: InfraiTool = {
  name: "account.byok.configure",
  module: "account-billing",
  description:
    "Configure a BYOK (Bring-Your-Own-Key) for any vendor — zero markup, full failover still applies. " +
    "Pro tier benefit (Standard gets $30 trial). Example: " +
    '{"provider":"openai","module":"ai-runtime","api_key":"sk-..."}. ' +
    "SECURITY: never log the api_key field.",
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["provider", "module", "api_key"],
    properties: {
      provider: { type: "string", description: "e.g. openai, anthropic, deepseek, resend, sendgrid, ses." },
      module: { type: "string", description: "e.g. ai-runtime, comm-email." },
      api_key: {
        type: "string",
        description: "Plaintext key — server encrypts at rest. Never returned in responses.",
        format: "password",
      },
      name: { type: ["string", "null"] },
      region: { type: ["string", "null"] },
      additional_config: {
        type: ["object", "null"],
        description: "Vendor-specific extras (e.g. AWS region, Azure resource group).",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "byok.register", module: "account-billing", action: "byok/configure", payload: args }, ctx),
};
