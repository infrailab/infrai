import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * captcha.verify — server-side verification of a captcha token from your
 * widget. Routes to the configured vendor's siteverify endpoint.
 *
 * Few-shot:
 *   { "token":"<client-captcha-token>", "remoteip":"203.0.113.5" }
 *   → ok:true, data:{ success:true, score:0.9, vendor:"turnstile" }
 */
export const captcha_verify: InfraiTool = {
  name: "captcha.verify",
  module: "captcha",
  description:
    "Verify a captcha token server-side across vendors (Turnstile / hCaptcha / reCAPTCHA) and return success + bot score. Example: " +
    '{"token":"<client-captcha-token>","remoteip":"203.0.113.5"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["token"],
    properties: {
      token: { type: "string", description: "Captcha response token from the client widget." },
      remoteip: { type: ["string", "null"], description: "End-user IP for fraud scoring." },
      vendor: { type: ["string", "null"], description: "Override the configured vendor." },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "captcha.verify", module: "captcha", action: "verify", payload: args }, ctx),
};
