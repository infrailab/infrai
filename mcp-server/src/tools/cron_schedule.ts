import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * cron.schedule — register a cron job. Either HTTP-URL POST or function_ref.
 *
 * Few-shot:
 *   { "cron_expr":"0 9 * * 1", "task_type":"http_url", "task_url":"https://api.acme.com/weekly" }
 *   → ok:true, data:{ job_id:"cron_...", next_run_at:"2026-05-26T09:00:00Z" }
 */
export const cron_schedule: InfraiTool = {
  name: "cron.schedule",
  module: "scheduling",
  description:
    "Register a recurring cron job. Triggers either an HTTP webhook or a registered function ref " +
    "with at-most-once/at-least-once semantics, timezone support, retry policy, and overlap policy. Example: " +
    '{"cron_expr":"0 9 * * 1","task_type":"http_url","task_url":"https://api.acme.com/weekly"}.',
  inputSchema: inputSchemaFrom(
    { module: "scheduling", name: "CronJob" },
    {
      overrides: {
        required: ["cron_expr", "task_type"],
        description: "Subset of CronJob the client supplies; server fills job_id / timestamps / status.",
      },
    }
  ),
  handler: (args, ctx) =>
    callInfrai({ capability: "scheduling.cron.create", module: "scheduling", action: "cron/schedule", payload: args }, ctx),
};
