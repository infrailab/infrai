import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * error.groups — list grouped errors (Sentry "issues" equivalent). Each group
 * collapses N events by fingerprint.
 *
 * Few-shot:
 *   { "status":"unresolved", "sort":"count_desc", "limit":20 }
 *   → ok:true, data:{ groups:[{ error_group_id:"errgrp_...", count:1042, title:"ValueError: bad input", ... }] }
 */
export const error_groups: InfraiTool = {
  name: "error.groups",
  module: "observability",
  description:
    "List grouped error issues (collapsed by fingerprint), sortable by count / last_seen / first_seen. Example: " +
    '{"status":"unresolved","sort":"count_desc","limit":20}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      status: { enum: ["unresolved", "resolved", "ignored", "all"], default: "unresolved" },
      sort: { enum: ["count_desc", "last_seen_desc", "first_seen_desc"], default: "last_seen_desc" },
      filter: { type: ["object", "null"] },
      limit: { type: "integer", minimum: 1, maximum: 200, default: 50 },
      cursor: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "observability.error.groups", module: "observability", action: "error/groups", payload: args, method: "GET" }, ctx),
};
