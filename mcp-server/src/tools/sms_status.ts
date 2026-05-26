import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * sms.status — delivery status of a sent message (queued / sent / delivered /
 * failed / undelivered) plus vendor delivery receipt fields.
 *
 * Few-shot:
 *   { "message_id":"sms_01HX2K9QVNBT8WJ7ABCDEFGHIJK" }
 *   → ok:true, data:{ message_id:"sms_...", status:"delivered" }
 */
export const sms_status: InfraiTool = {
  name: "sms.status",
  module: "sms",
  description:
    "Fetch the delivery status of a previously sent SMS by message_id. Example: " +
    '{"message_id":"sms_01HX2K9QVNBT8WJ7ABCDEFGHIJK"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["message_id"],
    properties: {
      message_id: { type: "string", description: "SmsSendResult.message_id." },
    },
  },
  handler: (args, ctx) =>
    callInfrai(
      {
        capability: "sms.status",
        pathParams: { id: String(args.message_id) },
        module: "sms",
        action: "status",
        method: "GET",
        payload: {},
      },
      ctx
    ),
};
