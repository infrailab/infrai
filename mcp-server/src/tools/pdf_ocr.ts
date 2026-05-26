import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * pdf.ocr — OCR a scanned PDF into searchable text in the chosen language.
 *
 * Few-shot:
 *   { "url":"https://example.com/scan.pdf", "lang":"auto", "quality":"accurate" }
 *   → ok:true, data:{ text:"...", pages:[...] }
 */
export const pdf_ocr: InfraiTool = {
  name: "pdf.ocr",
  module: "pdf",
  description:
    "Run OCR on a scanned PDF (URL or base64) and return recognized text per page. Example: " +
    '{"url":"https://example.com/scan.pdf","lang":"auto","quality":"accurate"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      url: { type: ["string", "null"] },
      content_base64: { type: ["string", "null"] },
      lang: { type: "string", default: "auto", description: "en | zh | ja | ... | auto." },
      quality: { enum: ["fast", "accurate"], default: "accurate" },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "pdf.ocr", module: "pdf", action: "ocr", payload: args }, ctx),
};
