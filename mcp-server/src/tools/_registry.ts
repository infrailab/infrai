/**
 * _registry.ts — the authoritative list of MCP tools exposed by
 * @infrai/mcp-server: 56 SSOT business tools (CORE_TOOLS) + 1 `infrai.discover`
 * meta-tool = 57 advertised in tools/list. Order matters for stable docs output
 * but not for runtime. Business tools are enriched at registration with
 * structured `examples` sourced from the SSOT discovery manifest.
 *
 * Layout (Wave 5 core + RCFIX-5 14-GA extension):
 *   --- Phase-1 core (33) ---
 *   ai-runtime       4 tools  (ai.chat / ai.chat_stream / ai.image.generate / ai.embed.create)
 *   comm-email       4 tools  (send / status / template.create / suppression.check)
 *   scheduling      10 tools  (cron×3 / queue×4 / webhook×3)
 *   observability    8 tools  (flag×4 / error×3 / alert×1)
 *   public-url       3 tools  (enable / upload / domain.add)
 *   account-billing  4 tools  (activate / whoami / topup / byok.configure)
 *   --- Phase-2 GA extension (23) — covers the remaining 9 of 14 GA modules ---
 *   ai-video         2 tools  (generate / status)
 *   sms              2 tools  (send / status)
 *   analytics        2 tools  (track / query.events)
 *   captcha          2 tools  (verify / create_widget)
 *   pdf              3 tools  (generate_from_html / parse / ocr)
 *   image-process    3 tools  (resize / watermark / pipeline)
 *   realtime         3 tools  (publish / token.issue / channel.create)
 *   storage          3 tools  (put_url / get_url / list)
 *   billing          3 tools  (customer.create / charge.create / subscription.create)
 *   ──────────────────────────────────────────────────────────────────────────
 *   TOTAL           56 tools  →  exposes ALL 14 GA modules
 *
 * NOTE: deploy / db / auth are archived (R9 → Phase 3 candidate) and are
 * intentionally NOT exposed here.
 */
import { ai_chat } from "./ai_chat.js";
import { ai_chat_stream } from "./ai_chat_stream.js";
import { ai_image_generate } from "./ai_image.js";
import { ai_embed_create } from "./ai_embed.js";

import { email_send } from "./email_send.js";
import { email_status } from "./email_status.js";
import { email_template_create } from "./email_template_create.js";
import { email_suppression_check } from "./email_suppression_check.js";

import { cron_schedule } from "./cron_schedule.js";
import { cron_list } from "./cron_list.js";
import { cron_trigger } from "./cron_trigger.js";

import { queue_publish } from "./queue_publish.js";
import { queue_subscribe } from "./queue_subscribe.js";
import { queue_stats } from "./queue_stats.js";
import { queue_dlq_requeue } from "./queue_dlq_requeue.js";

import { webhook_endpoint_create } from "./webhook_endpoint_create.js";
import { webhook_send } from "./webhook_send.js";
import { webhook_verify } from "./webhook_verify.js";

import { flag_is_enabled } from "./flag_is_enabled.js";
import { flag_get_value } from "./flag_get_value.js";
import { flag_create } from "./flag_create.js";
import { flag_rollout } from "./flag_rollout.js";

import { error_capture } from "./error_capture.js";
import { error_search } from "./error_search.js";
import { error_groups } from "./error_groups.js";
import { alert_create } from "./alert_create.js";

import { public_url_enable } from "./public_url_enable.js";
import { public_url_upload } from "./public_url_upload.js";
import { public_url_domain_add } from "./public_url_domain_add.js";

import { account_activate } from "./account_activate.js";
import { account_whoami } from "./account_whoami.js";
import { account_topup } from "./account_topup.js";
import { account_byok_configure } from "./account_byok_configure.js";

// --- Phase-2 GA extension (RCFIX-5): 9 remaining GA modules ---
import { ai_video_generate } from "./video_generate.js";
import { ai_video_status } from "./video_status.js";

import { sms_send } from "./sms_send.js";
import { sms_status } from "./sms_status.js";

import { analytics_track } from "./analytics_track.js";
import { analytics_query_events } from "./analytics_query_events.js";

import { captcha_verify } from "./captcha_verify.js";
import { captcha_create_widget } from "./captcha_create_widget.js";

import { pdf_generate_from_html } from "./pdf_generate_from_html.js";
import { pdf_parse } from "./pdf_parse.js";
import { pdf_ocr } from "./pdf_ocr.js";

import { image_process_resize } from "./image_process_resize.js";
import { image_process_watermark } from "./image_process_watermark.js";
import { image_process_pipeline } from "./image_process_pipeline.js";

import { realtime_publish } from "./realtime_publish.js";
import { realtime_token_issue } from "./realtime_token_issue.js";
import { realtime_channel_create } from "./realtime_channel_create.js";

import { storage_put_url } from "./storage_put_url.js";
import { storage_get_url } from "./storage_get_url.js";
import { storage_list } from "./storage_list.js";

import { billing_customer_create } from "./billing_customer_create.js";
import { billing_charge_create } from "./billing_charge_create.js";
import { billing_subscription_create } from "./billing_subscription_create.js";

import { infrai_discover, makeDiscoverHandler } from "./discover.js";

import type { InfraiTool } from "./_types.js";
import { capabilityFor, examplesFor } from "../_discovery.js";

/**
 * Facade-name → discovery-manifest capability id, for the tools whose SDK
 * facade name differs from the gateway capability they route through. Mirrors
 * the `capability:` each tool's handler already passes to callInfrai (single
 * link, surfaced here so discovery can source the manifest example). Tools
 * absent from this map resolve by name (their facade name == the manifest id,
 * e.g. "email.send"). MCP-only tools with no manifest capability (flag/queue
 * internals, etc.) resolve to nothing and carry no example — honest omission.
 */
const CAPABILITY_OF: Record<string, string> = {
  "account.byok.configure": "byok.register",
  "ai.embed.create": "ai.embed",
  "ai.image.generate": "ai.image",
  "ai.video.generate": "video.generate",
  "ai.video.status": "video.status",
  "captcha.create_widget": "captcha.widget.create",
  "cron.list": "scheduling.cron.list",
  "cron.schedule": "scheduling.cron.create",
  "email.status": "email.get",
  "error.capture": "observability.error.capture",
  "error.groups": "observability.error.groups",
  "image_process.resize": "image.process",
  "image_process.watermark": "image.process",
  "pdf.generate_from_html": "pdf.generate",
  "public_url.domain.add": "public_url.domain.create",
  "public_url.enable": "public_url.create",
  "queue.publish": "scheduling.queue.publish",
  "storage.get_url": "storage.object.presign",
  "storage.list": "storage.bucket.list",
  "storage.put_url": "storage.object.presign",
};

const CORE_TOOLS: InfraiTool[] = [
  // ai-runtime (4)
  ai_chat,
  ai_chat_stream,
  ai_image_generate,
  ai_embed_create,
  // comm-email (4)
  email_send,
  email_status,
  email_template_create,
  email_suppression_check,
  // scheduling: cron (3)
  cron_schedule,
  cron_list,
  cron_trigger,
  // scheduling: queue (4)
  queue_publish,
  queue_subscribe,
  queue_stats,
  queue_dlq_requeue,
  // scheduling: webhook (3)
  webhook_endpoint_create,
  webhook_send,
  webhook_verify,
  // observability: flag (4)
  flag_is_enabled,
  flag_get_value,
  flag_create,
  flag_rollout,
  // observability: error (3) + alert (1)
  error_capture,
  error_search,
  error_groups,
  alert_create,
  // public-url (3)
  public_url_enable,
  public_url_upload,
  public_url_domain_add,
  // account-billing (4)
  account_activate,
  account_whoami,
  account_topup,
  account_byok_configure,
  // ── Phase-2 GA extension (RCFIX-5) ──────────────────────────────────────
  // ai-video (2)
  ai_video_generate,
  ai_video_status,
  // sms (2)
  sms_send,
  sms_status,
  // analytics (2)
  analytics_track,
  analytics_query_events,
  // captcha (2)
  captcha_verify,
  captcha_create_widget,
  // pdf (3)
  pdf_generate_from_html,
  pdf_parse,
  pdf_ocr,
  // image-process (3)
  image_process_resize,
  image_process_watermark,
  image_process_pipeline,
  // realtime (3)
  realtime_publish,
  realtime_token_issue,
  realtime_channel_create,
  // storage (3)
  storage_put_url,
  storage_get_url,
  storage_list,
  // billing (3)
  billing_customer_create,
  billing_charge_create,
  billing_subscription_create,
];

if (CORE_TOOLS.length !== 56) {
  throw new Error(
    `[infrai-mcp] core tool registry must have exactly 56 entries; got ${CORE_TOOLS.length}.`
  );
}

/**
 * Enrich a business tool with its discovery-manifest link: resolve the backing
 * capability id and attach the structured `examples` bag (sourced from the
 * manifest — never hand-written). Also embeds the structured example into the
 * tool's `inputSchema.examples` (valid JSON Schema; the MCP SDK passes through
 * extra top-level keys), which is the protocol-legal place an MCP client can
 * read a machine-readable sample payload from `tools/list`.
 */
function enrich(tool: InfraiTool): InfraiTool {
  const capability = CAPABILITY_OF[tool.name] ?? tool.name;
  const cap = capabilityFor({ name: tool.name, capability });
  const examples = examplesFor(cap);
  // Point agents at the live discovery tool (idempotent: never double-append).
  const description = tool.description.includes("infrai.discover")
    ? tool.description
    : tool.description +
      ` For the CURRENT vendors/models and availability, call infrai.discover {"capability":"${capability}"}.`;
  const out: InfraiTool = { ...tool, capability, description };
  if (examples) {
    out.examples = examples;
    // Surface the structured payload to MCP clients via JSON-Schema `examples`
    // (an array of valid instances) on the top-level object schema. Clone the
    // schema so we never mutate the shared SSOT-derived object.
    if (examples.json) {
      out.inputSchema = { ...tool.inputSchema, examples: [examples.json] };
    }
  }
  return out;
}

/** Map an MCP facade tool name to its backing manifest capability id. */
function facadeToCapability(toolName: string): string | undefined {
  return CAPABILITY_OF[toolName] ?? toolName;
}

// Wire the discover meta-tool's handler with the facade→capability resolver
// (done here, not in discover.ts, to avoid a circular import).
infrai_discover.handler = makeDiscoverHandler(facadeToCapability);

/**
 * The full advertised tool set: the 56 SSOT business tools (enriched with
 * manifest examples) plus the `infrai.discover` meta-tool for on-demand
 * capability/params/examples lookup.
 */
export const ALL_TOOLS: InfraiTool[] = [
  ...CORE_TOOLS.map(enrich),
  infrai_discover,
];

export function getTool(name: string): InfraiTool | undefined {
  return ALL_TOOLS.find((t) => t.name === name);
}

export function toolNames(): string[] {
  return ALL_TOOLS.map((t) => t.name);
}

/** Business tools only (excludes the infrai.discover meta-tool). */
export function businessTools(): InfraiTool[] {
  return ALL_TOOLS.filter((t) => t.name !== infrai_discover.name);
}
