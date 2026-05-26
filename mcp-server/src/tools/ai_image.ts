import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.image.generate — text-to-image. Routes across DALL-E / FLUX / SDXL /
 * Doubao / Wanx with the same Failover + cost-cap semantics as ai.chat.
 *
 * Few-shot:
 *   { "prompt":"a corgi astronaut", "size":"1024x1024", "n":1 }
 *   → ok:true, data:{ images:[{ url:"https://..." }], usage:{...} }
 */
export const ai_image_generate: InfraiTool = {
  name: "ai.image.generate",
  module: "ai-runtime",
  description:
    "Text-to-image with cross-vendor routing (DALL-E / FLUX / SDXL / Doubao / Wanx). " +
    "Returns URLs or base64 PNG. Example: " +
    '{"prompt":"a corgi astronaut floating in space","size":"1024x1024","quality":"hd"}.',
  inputSchema: inputSchemaFrom({ module: "ai-runtime", name: "ImageGenerateRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "ai.image", module: "ai-runtime", action: "image/generate", payload: args }, ctx),
};
