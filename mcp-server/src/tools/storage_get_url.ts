import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * storage.get_url — mint a presigned download URL for an object.
 *
 * Few-shot:
 *   { "bucket_id":"bkt_42", "key":"uploads/photo.jpg", "ttl_seconds":3600 }
 *   → ok:true, data:{ url:"https://...", expires_at:"..." }
 */
export const storage_get_url: InfraiTool = {
  name: "storage.get_url",
  module: "storage",
  description:
    "Generate a presigned download URL for a stored object, with optional content-disposition. Example: " +
    '{"bucket_id":"bkt_42","key":"uploads/photo.jpg","ttl_seconds":3600}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["bucket_id", "key"],
    properties: {
      bucket_id: { type: "string" },
      key: { type: "string" },
      ttl_seconds: { type: "integer", minimum: 60, maximum: 604800, default: 3600 },
      response_disposition: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai(
      {
        capability: "storage.object.presign",
        pathParams: { bucket: String(args.bucket_id), key: String(args.key) },
        module: "storage",
        action: "get_url",
        payload: { ...args, op: "get" },
      },
      ctx
    ),
};
