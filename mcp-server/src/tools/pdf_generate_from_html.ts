import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * pdf.generate_from_html — render an HTML string to a PDF document.
 *
 * Few-shot:
 *   { "html":"<h1>Invoice #42</h1>", "page_size":"A4", "orientation":"portrait" }
 *   → ok:true, data:{ document_id:"pdf_...", url:"https://..." }
 */
export const pdf_generate_from_html: InfraiTool = {
  name: "pdf.generate_from_html",
  module: "pdf",
  description:
    "Render an HTML string into a PDF (headless-Chromium backend) with page size / orientation control. Example: " +
    '{"html":"<h1>Invoice #42</h1>","page_size":"A4","orientation":"portrait"}.',
  inputSchema: {
    type: "object",
    additionalProperties: false,
    required: ["html"],
    properties: {
      html: { type: "string", description: "HTML source to render." },
      page_size: { enum: ["A4", "A3", "Letter", "Legal"], default: "A4" },
      orientation: { enum: ["portrait", "landscape"], default: "portrait" },
      header_html: { type: ["string", "null"] },
      footer_html: { type: ["string", "null"] },
    },
  },
  handler: (args, ctx) =>
    callInfrai({ capability: "pdf.generate", module: "pdf", action: "generate/html", payload: args }, ctx),
};
