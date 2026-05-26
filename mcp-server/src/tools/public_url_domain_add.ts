import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * public_url.domain.add — register a custom domain. Returns DNS records to add;
 * Infrai polls for verification + provisions ACME certs (auto-renew).
 *
 * Few-shot:
 *   { "domain":"links.acme.com" }
 *   → ok:true, data:{ domain:"links.acme.com", status:"pending_verification",
 *                     dns_records:[{ type:"CNAME", name:"links", value:"edge.infrailab.com" }] }
 */
export const public_url_domain_add: InfraiTool = {
  name: "public_url.domain.add",
  module: "public-url",
  description:
    "Register a custom domain for tunnels / file URLs. Returns DNS records you must add; Infrai handles ACME cert lifecycle. Example: " +
    '{"domain":"links.acme.com"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["domain"],
    properties: {
      domain: { type: "string", description: "Apex or subdomain (e.g. links.acme.com)." },
      label: { type: ["string", "null"] },
      cert_auto_renew: { type: "boolean", default: true },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "public_url.domain.create", module: "public-url", action: "domain/add", payload: args }, ctx),
};
