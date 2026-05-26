import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * realtime.token.issue — mint a short-lived client token scoped to channels
 * and capabilities (subscribe / publish / presence).
 *
 * Few-shot:
 *   { "client_id":"user_42", "channels":["room-42"], "capabilities":["subscribe","presence"], "ttl_seconds":3600 }
 *   → ok:true, data:{ token:"...", jti:"...", expires_at:"..." }
 */
export const realtime_token_issue: InfraiTool = {
  name: "realtime.token.issue",
  module: "realtime",
  description:
    "Issue a scoped, short-lived realtime client token so browsers connect directly without leaking your API key. Example: " +
    '{"client_id":"user_42","channels":["room-42"],"capabilities":["subscribe","presence"],"ttl_seconds":3600}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["client_id"],
    properties: {
      client_id: { type: "string" },
      channels: { type: "array", items: { type: "string" }, default: [] },
      capabilities: {
        type: "array",
        items: { enum: ["subscribe", "publish", "presence"] },
        default: ["subscribe", "publish", "presence"],
      },
      ttl_seconds: { type: "integer", minimum: 60, maximum: 86400, default: 3600 },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "realtime.token.issue", module: "realtime", action: "token/issue", payload: args }, ctx),
};
