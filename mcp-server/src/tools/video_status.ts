import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.video.status — fetch the current state of a video generation job.
 *
 * Few-shot:
 *   { "job_id":"vid_01HX2K9QVNBT8WJ7ABCDEFGHIJK" }
 *   → ok:true, data:{ job_id:"vid_...", status:"completed", url:"https://..." }
 */
export const ai_video_status: InfraiTool = {
  name: "ai.video.status",
  module: "ai-video",
  description:
    "Get the status / result URL of a previously submitted ai.video.generate job. " +
    "Poll until status is completed or failed. Example: " +
    '{"job_id":"vid_01HX2K9QVNBT8WJ7ABCDEFGHIJK"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["job_id"],
    properties: {
      job_id: { type: "string", description: "VideoJob id returned by ai.video.generate." },
    },
  },
  handler: (args, ctx) =>
    callInfrai(
      {
        capability: "video.status",
        pathParams: { id: String(args.job_id) },
        module: "ai-video",
        action: "status",
        method: "GET",
        payload: {},
      },
      ctx
    ),
};
