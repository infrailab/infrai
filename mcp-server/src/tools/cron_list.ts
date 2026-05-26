import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * cron.list — paginated list of cron jobs for current project.
 *
 * Few-shot:
 *   { "status":"active", "limit":50 } → ok:true, data:{ jobs:[...], next_cursor:null }
 */
export const cron_list: InfraiTool = {
  name: "cron.list",
  module: "scheduling",
  description:
    "List cron jobs in the current project, optionally filtered by status. Example: " +
    '{"status":"active","limit":50}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      status: { enum: ["active", "disabled", "exhausted", "deleted"] },
      limit: { type: "integer", minimum: 1, maximum: 200, default: 50 },
      cursor: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "scheduling.cron.list", module: "scheduling", action: "cron/list", payload: args, method: "GET" }, ctx),
};
