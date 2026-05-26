import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * cron.trigger — manually fire a cron job NOW (out-of-schedule). Useful for
 * smoke tests / replays. Honors job's retry + overlap policy.
 *
 * Few-shot:
 *   { "job_id":"cron_01HX..." } → ok:true, data:{ run_id:"cronrun_...", status:"queued" }
 */
export const cron_trigger: InfraiTool = {
  name: "cron.trigger",
  module: "scheduling",
  description:
    "Manually run a cron job immediately (out-of-schedule). Example: " +
    '{"job_id":"cron_01HX..."}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["job_id"],
    properties: {
      job_id: { type: "string", pattern: "^cron_[A-Za-z0-9]{20,}$" },
      payload_override: {
        type: ["object", "null"],
        description: "Optional payload override for this single run.",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "cron/trigger", payload: args }, ctx),
};
