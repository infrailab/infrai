import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * image_process.pipeline — apply an ordered list of transform ops in one pass
 * (resize → crop → compress → watermark, etc.). Up to 20 ops.
 *
 * Few-shot:
 *   { "image":"https://example.com/photo.jpg", "ops":[{"op":"resize","params":{"width":800}},{"op":"compress","params":{"quality":80}}] }
 *   → ok:true, data:{ image_id:"img_...", url:"https://..." }
 */
export const image_process_pipeline: InfraiTool = {
  name: "image_process.pipeline",
  module: "image-process",
  description:
    "Apply an ordered transform pipeline (resize / crop / rotate / compress / watermark / smart_crop ...) in one call. Example: " +
    '{"image":"https://example.com/photo.jpg","ops":[{"op":"resize","params":{"width":800}},{"op":"compress","params":{"quality":80}}]}.',
  inputSchema: inputSchemaFrom({ module: "image-process", name: "ImageProcessRequest" }),
  handler: (args, ctx) =>
    callInfrai({ module: "image-process", action: "pipeline", payload: args }, ctx),
};
