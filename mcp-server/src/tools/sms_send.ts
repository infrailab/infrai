import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * sms.send — transactional SMS. Mirrors email.send modes:
 *   default_vendor / verified_sender / byok. China outbound passes an ICP
 *   content review before submit (SMS_CONTENT_REJECTED if blocked).
 *
 * Few-shot:
 *   { "to":"+14155550100", "body":"Your code is 123456" }
 *   → ok:true, data:{ message_id:"sms_...", status:"queued" }
 */
export const sms_send: InfraiTool = {
  name: "sms.send",
  module: "sms",
  description:
    "Send transactional SMS via shared vendor / verified sender / BYOK (Twilio / Tencent / Aliyun). " +
    "Built-in suppression, templating, scheduling, and China ICP content review. Example: " +
    '{"to":"+14155550100","body":"Your verification code is 123456"}.',
  inputSchema: inputSchemaFrom({ module: "sms", name: "SmsSendRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "sms.send", module: "sms", action: "send", payload: args }, ctx),
};
