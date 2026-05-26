import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * image_process.watermark — overlay a text or image watermark.
 *
 * Few-shot:
 *   { "image":"https://example.com/photo.jpg", "text":"© Infrai", "position":"bottom-right", "opacity":0.6 }
 *   → ok:true, data:{ image_id:"img_...", url:"https://..." }
 */
export const image_process_watermark: InfraiTool = {
  name: "image_process.watermark",
  module: "image-process",
  description:
    "Overlay a text or image watermark on an image at a chosen position/opacity. Example: " +
    '{"image":"https://example.com/photo.jpg","text":"© Infrai","position":"bottom-right","opacity":0.6}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["image"],
    properties: {
      image: { type: "string", description: "URL or base64-encoded image bytes." },
      text: { type: ["string", "null"] },
      image_overlay: { type: ["string", "null"], description: "URL/base64 of an overlay image." },
      position: {
        enum: ["top-left", "top-right", "bottom-left", "bottom-right", "center"],
        default: "bottom-right",
      },
      opacity: { type: "number", minimum: 0, maximum: 1, default: 0.6 },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "image.process", module: "image-process", action: "watermark", payload: args }, ctx),
};
