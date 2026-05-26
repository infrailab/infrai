import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * pdf.parse — extract text, outline, and metadata from a PDF (by URL or
 * base64 bytes). Optional page range.
 *
 * Few-shot:
 *   { "url":"https://example.com/report.pdf", "pages":[1,5] }
 *   → ok:true, data:{ text:"...", outline:[...], metadata:{...} }
 */
export const pdf_parse: InfraiTool = {
  name: "pdf.parse",
  module: "pdf",
  description:
    "Extract text, outline, and metadata from a PDF supplied by URL or base64. Optional page range. Example: " +
    '{"url":"https://example.com/report.pdf","pages":[1,5]}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    properties: {
      url: { type: ["string", "null"], description: "URL of the source PDF." },
      content_base64: { type: ["string", "null"], description: "Base64 PDF bytes (alternative to url)." },
      pages: {
        type: ["array", "null"],
        items: { type: "integer", minimum: 1 },
        description: "Optional [start, end] page range (1-based).",
      },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ module: "pdf", action: "parse", payload: args }, ctx),
};
