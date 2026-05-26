import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * error.capture — Sentry-style exception ingestion with fingerprinting +
 * grouping + optional breadcrumbs. Returns a dashboard URL.
 *
 * Few-shot:
 *   { "exception":{"type":"ValueError","message":"bad input","stacktrace":"..."}, "level":"error" }
 *   → ok:true, data:{ event_id:"evt_err_...", error_group_id:"errgrp_...", dashboard_url:"https://..." }
 */
export const error_capture: InfraiTool = {
  name: "error.capture",
  module: "observability",
  description:
    "Capture an exception / error event with auto-grouping, breadcrumbs, and a deep-link to the dashboard. Example: " +
    '{"exception":{"type":"ValueError","message":"bad input","stacktrace":"..."},"level":"error","tags":{"service":"checkout"}}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["exception"],
    properties: {
      exception: {
        type: "object",
        required: ["type", "message"],
        properties: {
          type: { type: "string" },
          message: { type: "string" },
          stacktrace: { type: ["string", "null"] },
        },
      },
      level: { enum: ["debug", "info", "warning", "error", "fatal"], default: "error" },
      tags: { type: ["object", "null"] },
      user: { type: ["object", "null"] },
      breadcrumbs: { type: ["array", "null"], items: { type: "object" } },
      fingerprint: { type: ["array", "null"], items: { type: "string" }, description: "Manual grouping override." },
      environment: { type: ["string", "null"] },
      release: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "observability.error.capture", module: "observability", action: "error/capture", payload: args }, ctx),
};
