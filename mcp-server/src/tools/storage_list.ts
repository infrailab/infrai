import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * storage.list — list objects in a bucket under an optional prefix. Cursor-paginated.
 *
 * Few-shot:
 *   { "bucket_id":"bkt_42", "prefix":"uploads/", "limit":1000 }
 *   → ok:true, data:{ objects:[...], next_cursor:null }
 */
export const storage_list: InfraiTool = {
  name: "storage.list",
  module: "storage",
  description:
    "List objects in a bucket under an optional key prefix; cursor-paginated. Example: " +
    '{"bucket_id":"bkt_42","prefix":"uploads/","limit":1000}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["bucket_id"],
    properties: {
      bucket_id: { type: "string" },
      prefix: { type: ["string", "null"] },
      cursor: { type: ["string", "null"] },
      limit: { type: "integer", minimum: 1, maximum: 1000, default: 1000 },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "storage.bucket.list", module: "storage", action: "list", payload: args }, ctx),
};
