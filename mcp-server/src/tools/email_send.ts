import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * email.send — transactional email. Three modes:
 *   - "default_vendor": ship via Infrai's shared @send.infrai.ai (instant, no setup)
 *   - "verified_domain": from your verified domain (better deliverability)
 *   - "byok": route through your own Resend / SendGrid / SES key (zero markup)
 *
 * Few-shot:
 *   { "to":"alice@example.com", "subject":"Welcome", "html":"<p>Hi!</p>" }
 *   → ok:true, data:{ message_id:"em_..", queued_at:"2026-05-23T..." }
 */
export const email_send: InfraiTool = {
  name: "email.send",
  module: "comm-email",
  description:
    "Send transactional email via shared vendor / verified domain / BYOK. " +
    "Built-in suppression list, retry, and deliverability tracking. Example: " +
    '{"to":"alice@example.com","subject":"Welcome","html":"<p>Hi!</p>","mode":"default_vendor"}.',
  inputSchema: inputSchemaFrom({ module: "comm-email", name: "EmailSendRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "email.send", module: "comm-email", action: "send", payload: args }, ctx),
};
