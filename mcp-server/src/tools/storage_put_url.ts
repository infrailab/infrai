import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * storage.put_url — mint a presigned upload URL so a client can PUT bytes
 * straight to the bucket without proxying through your server.
 *
 * Few-shot:
 *   { "bucket_id":"bkt_42", "key":"uploads/photo.jpg", "ttl_seconds":300, "content_type":"image/jpeg" }
 *   → ok:true, data:{ url:"https://...", method:"PUT", expires_at:"..." }
 */
export const storage_put_url: InfraiTool = {
  name: "storage.put_url",
  module: "storage",
  description:
    "Generate a presigned upload URL for direct client-to-bucket PUT (S3 / R2 / GCS / self-hosted). Example: " +
    '{"bucket_id":"bkt_42","key":"uploads/photo.jpg","ttl_seconds":300,"content_type":"image/jpeg"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["bucket_id", "key"],
    properties: {
      bucket_id: { type: "string" },
      key: { type: "string" },
      ttl_seconds: { type: "integer", minimum: 60, maximum: 86400, default: 300 },
      max_bytes: { type: ["integer", "null"], minimum: 1 },
      content_type: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai(
      {
        capability: "storage.object.presign",
        pathParams: { bucket: String(args.bucket_id), key: String(args.key) },
        module: "storage",
        action: "put_url",
        payload: { ...args, op: "put" },
      },
      ctx
    ),
};
