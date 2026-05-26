import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * captcha.create_widget — provision a sitekey/secret pair for a vendor and
 * return the client snippet + sitekey. Supports weekly rotation.
 *
 * Few-shot:
 *   { "vendor":"turnstile", "sitekey_label":"checkout" }
 *   → ok:true, data:{ sitekey:"0x...", widget_snippet:"<div ...>" }
 */
export const captcha_create_widget: InfraiTool = {
  name: "captcha.create_widget",
  module: "captcha",
  description:
    "Create a captcha widget (sitekey + secret) for a vendor and return the client embed snippet. Example: " +
    '{"vendor":"turnstile","sitekey_label":"checkout"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      vendor: { type: ["string", "null"], description: "turnstile | hcaptcha | recaptcha." },
      sitekey_label: { type: "string", default: "default" },
      rotate: { type: "boolean", default: false, description: "Weekly sitekey rotation." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "captcha.widget.create", module: "captcha", action: "widget/create", payload: args }, ctx),
};
