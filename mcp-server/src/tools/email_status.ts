import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * email.status — lookup delivery state for one message_id.
 *
 * Few-shot:
 *   { "message_id":"em_01HX..." } → ok:true, data:{ status:"delivered", events:[...] }
 */
export const email_status: InfraiTool = {
  name: "email.status",
  module: "comm-email",
  description:
    "Get current delivery status (queued / sent / delivered / bounced / complained / opened / clicked) " +
    "for a previously-sent message. Example: " +
    '{"message_id":"em_01HX..."}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["message_id"],
    properties: {
      message_id: {
        type: "string",
        pattern: "^em_[A-Za-z0-9]{20,}$",
        description: "ID returned by email.send.",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai(
      {
        capability: "email.get",
        pathParams: { id: String(args.message_id) },
        module: "comm-email",
        action: "status",
        payload: {},
        method: "GET",
      },
      ctx
    ),
};
