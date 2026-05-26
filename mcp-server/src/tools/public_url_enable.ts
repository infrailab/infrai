import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * public_url.enable — expose a local port via a public HTTPS tunnel (ngrok-style).
 * Optional basic-auth, IP allowlist, geo allowlist, rate limit, custom domain.
 *
 * Few-shot:
 *   { "local_port":3000, "label":"dev-preview", "auth":"basic", "auth_summary":"team:s3cret" }
 *   → ok:true, data:{ url_id:"purl_tun_...", url:"https://abc.public.infrailab.com" }
 */
export const public_url_enable: InfraiTool = {
  name: "public_url.enable",
  module: "public-url",
  description:
    "Expose a local port to the internet via an HTTPS tunnel with optional auth / IP allowlist / rate limit. Example: " +
    '{"local_port":3000,"label":"dev-preview","auth":"basic","auth_summary":"team:s3cret","rate_limit_rps":50}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["local_port"],
    properties: {
      local_port: { type: "integer", minimum: 1, maximum: 65535 },
      subdomain: { type: ["string", "null"], description: "Request specific subdomain (subject to availability)." },
      custom_domain: { type: ["string", "null"] },
      auth: { enum: ["none", "basic", "oauth"], default: "none" },
      auth_summary: { type: ["string", "null"], description: "Format depends on auth type." },
      ip_allowlist: { type: ["array", "null"], items: { type: "string" } },
      geo_allowlist: { type: ["array", "null"], items: { type: "string" } },
      rate_limit_rps: { type: ["integer", "null"], minimum: 1 },
      label: { type: ["string", "null"] },
      tags: { type: ["object", "null"] },
      ttl_seconds: { type: ["integer", "null"], minimum: 60 },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "public_url.create", module: "public-url", action: "tunnel/enable", payload: args }, ctx),
};
