import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * realtime.channel.create — provision a channel (public / private / presence).
 *
 * Few-shot:
 *   { "name":"room-42", "type":"presence" }
 *   → ok:true, data:{ channel_id:"chan_...", name:"room-42", type:"presence" }
 */
export const realtime_channel_create: InfraiTool = {
  name: "realtime.channel.create",
  module: "realtime",
  description:
    "Create a realtime channel with an access type (public / private / presence). Example: " +
    '{"name":"room-42","type":"presence"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["name"],
    properties: {
      name: { type: "string" },
      type: { enum: ["public", "private", "presence"], default: "public" },
      vendor: { type: ["string", "null"] },
      mode: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "realtime.channel.create", module: "realtime", action: "channel/create", payload: args }, ctx),
};
