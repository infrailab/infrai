import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * realtime.publish — publish an event to a channel (fan-out to subscribers).
 * Idempotent on idempotency_key.
 *
 * Few-shot:
 *   { "channel":"room-42", "event":"message", "data":{ "text":"hi" } }
 *   → ok:true, data:{ published:true, recipients:3 }
 */
export const realtime_publish: InfraiTool = {
  name: "realtime.publish",
  module: "realtime",
  description:
    "Publish an event with a JSON payload to a realtime channel (Pusher / Ably / self-hosted WS backend). Example: " +
    '{"channel":"room-42","event":"message","data":{"text":"hi"}}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["channel", "event", "data"],
    properties: {
      channel: { type: "string" },
      event: { type: "string" },
      data: { type: "object", additionalProperties: true },
      idempotency_key: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "realtime.publish", module: "realtime", action: "publish", payload: args }, ctx),
};
