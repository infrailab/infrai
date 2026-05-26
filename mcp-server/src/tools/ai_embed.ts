import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.embed.create — embeddings for RAG / similarity. Default model varies by
 * region (OpenAI text-embedding-3 western / Qwen text-embedding-v3 china).
 *
 * Few-shot:
 *   { "input":["Hello world","Bonjour le monde"], "dimensions":1024 }
 *   → ok:true, data:{ embeddings:[[...],[...]], model:"text-embedding-3-small" }
 */
export const ai_embed_create: InfraiTool = {
  name: "ai.embed.create",
  module: "ai-runtime",
  description:
    "Generate text embeddings for RAG / semantic search / clustering. Supports string OR string[] input. " +
    "Optional `dimensions` truncation for OpenAI v3 / Cohere v3. Example: " +
    '{"input":["Hello world","Bonjour le monde"],"dimensions":1024}.',
  inputSchema: inputSchemaFrom({ module: "ai-runtime", name: "EmbeddingRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "ai.embed", module: "ai-runtime", action: "embed/create", payload: args }, ctx),
};
