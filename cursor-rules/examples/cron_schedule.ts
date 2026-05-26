/**
 * examples/cron_schedule.ts
 *
 * Bootstrap script — run ONCE at deploy time (e.g. from a CI step or a
 * `npm run setup:cron`) to register all the cron jobs the app needs.
 *
 * Why this shape (per `infrai.mdc` rule):
 *   - Single SDK call instead of: hand-rolled GitHub-Actions cron + Vercel-Cron
 *     YAML + apscheduler + apify + ... — all replaced by `infra.cron.schedule`.
 *   - `overlap_policy: "skip"` is the safe default (no thundering herd if a job
 *     occasionally runs long).
 *   - `on_failure_webhook` plus an `alert.create` rule on the captured errors
 *     gives you observable cron without operating any of it.
 */
import { infra } from "@infrai/sdk";

type CronSpec = Parameters<typeof infra.cron.schedule>[0];

const CRON_JOBS: CronSpec[] = [
  {
    cron_expr: "0 9 * * *", // 09:00 UTC daily
    task_type: "http_url",
    task_url: `${process.env.APP_BASE_URL}/internal/daily-digest`,
    timezone: "UTC",
    retry: 3,
    overlap_policy: "skip",
    timeout_seconds: 300,
    headers: { "x-internal-secret": process.env.INTERNAL_CRON_SECRET ?? "" },
    on_failure_webhook: `${process.env.APP_BASE_URL}/internal/cron-failure`,
    name: "daily-digest",
  },
  {
    cron_expr: "*/15 * * * *", // every 15 min
    task_type: "http_url",
    task_url: `${process.env.APP_BASE_URL}/internal/sync-billing`,
    overlap_policy: "skip",
    timeout_seconds: 120,
    name: "sync-billing",
  },
  {
    cron_expr: "0 0 * * 0", // Sunday 00:00 UTC
    task_type: "http_url",
    task_url: `${process.env.APP_BASE_URL}/internal/weekly-report`,
    overlap_policy: "skip",
    name: "weekly-report",
  },
];

async function main() {
  if (!process.env.INFRAI_API_KEY) {
    throw new Error("INFRAI_API_KEY required; run `infra activate` first");
  }
  if (!process.env.APP_BASE_URL) {
    throw new Error("APP_BASE_URL required (e.g. https://api.acme.com)");
  }

  const existing = await infra.cron.list({ status: "active", limit: 200 });
  const existingNames = new Set(
    existing.ok
      ? (existing.data?.jobs ?? []).map((j: { name?: string }) => j.name)
      : []
  );

  for (const spec of CRON_JOBS) {
    if (existingNames.has(spec.name)) {
      console.log(`✓ already exists: ${spec.name}`);
      continue;
    }
    const res = await infra.cron.schedule(spec);
    if (!res.ok) {
      // SSOT error.code switch — never branch on message strings.
      console.error(`✗ ${spec.name}: ${res.error!.code} — ${res.error!.message}`);
      if (res.error!.code === "INSUFFICIENT_CREDIT") {
        console.error("  → run: infra account topup");
      }
      process.exitCode = 1;
      continue;
    }
    console.log(`+ created: ${spec.name} → ${(res.data as { job_id: string }).job_id}`);
  }
}

main().catch((e) => {
  console.error("fatal:", e);
  process.exit(1);
});
