import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.video.generate — text-to-video. Async job; returns a VideoJob you poll
 * (or subscribe via webhooks `video.*`). Routes across vendors by `quality`.
 *
 * Few-shot:
 *   { "prompt":"a timelapse of a city skyline at dusk", "quality":"standard", "duration_seconds":5, "aspect_ratio":"16:9" }
 *   → ok:true, data:{ job_id:"vid_...", status:"queued" }
 */
export const ai_video_generate: InfraiTool = {
  name: "ai.video.generate",
  module: "ai-video",
  description:
    "Text-to-video generation with cross-vendor routing (Sora / Kling / Runway / Doubao-video). " +
    "Returns an async VideoJob you poll or receive via `video.*` webhooks. Example: " +
    '{"prompt":"a timelapse of a city skyline at dusk","quality":"standard","duration_seconds":5,"aspect_ratio":"16:9"}.',
  inputSchema: inputSchemaFrom({ module: "ai-runtime", name: "VideoGenerateRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "video.generate", module: "ai-runtime", action: "video/generate", payload: args }, ctx),
};
