import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * public_url.upload — upload a file and get a public URL (signed, TTL'd,
 * optional password, optional download-count cap).
 *
 * Few-shot:
 *   { "filename":"invoice.pdf", "content_base64":"<...>", "content_type":"application/pdf", "ttl_seconds":3600 }
 *   → ok:true, data:{ url_id:"purl_file_...", url:"https://files.public.infrailab.com/..." }
 */
export const public_url_upload: InfraiTool = {
  name: "public_url.upload",
  module: "public-url",
  description:
    "Upload a file (base64) and get a public URL with optional TTL / password / download cap / IP allowlist. Example: " +
    '{"filename":"invoice.pdf","content_base64":"<...>","content_type":"application/pdf","ttl_seconds":3600,"max_downloads":5}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["filename", "content_base64"],
    properties: {
      filename: { type: "string" },
      content_base64: { type: "string", description: "Base64-encoded file body." },
      content_type: { type: ["string", "null"] },
      subdomain: { type: ["string", "null"] },
      custom_domain: { type: ["string", "null"] },
      path_alias: { type: ["string", "null"] },
      auth: { enum: ["none", "basic", "oauth"], default: "none" },
      password: { type: ["string", "null"] },
      ttl_seconds: { type: ["integer", "null"], minimum: 60, default: 86400 },
      max_downloads: { type: ["integer", "null"], minimum: 1 },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "public-url", action: "file/upload", payload: args }, ctx),
};
