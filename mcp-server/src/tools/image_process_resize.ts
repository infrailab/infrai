import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * image_process.resize — resize an image to width/height (URL or base64 in).
 *
 * Few-shot:
 *   { "image":"https://example.com/photo.jpg", "width":800, "fit":"cover" }
 *   → ok:true, data:{ image_id:"img_...", url:"https://..." }
 */
export const image_process_resize: InfraiTool = {
  name: "image_process.resize",
  module: "image-process",
  description:
    "Resize an image (URL or base64) to a target width/height with a fit strategy. Example: " +
    '{"image":"https://example.com/photo.jpg","width":800,"fit":"cover"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["image"],
    properties: {
      image: { type: "string", description: "URL or base64-encoded image bytes." },
      width: { type: ["integer", "null"], minimum: 1 },
      height: { type: ["integer", "null"], minimum: 1 },
      fit: { enum: ["cover", "contain", "fill", "inside", "outside"], default: "cover" },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "image.process", module: "image-process", action: "resize", payload: args }, ctx),
};
