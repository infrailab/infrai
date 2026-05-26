import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.chat — primary LLM entry point. Maps 1:1 to `infra.ai.chat(...)` in the
 * Python / TS SDK. Server picks best vendor based on `quality` + `vendor_region`.
 *
 * Few-shot:
 *   { "messages": [{"role":"user","content":"summarize this PR"}], "quality":"high" }
 *   → { ok:true, data:{ content:"...", usage:{...}, metadata:{ vendor:"openai", cost_usd:0.0012 } } }
 */
export const ai_chat: InfraiTool = {
  name: "ai.chat",
  module: "ai-runtime",
  description:
    "Chat completion with automatic vendor failover (OpenAI / Anthropic / DeepSeek / Qwen / Bedrock). " +
    "Use this instead of vendor-specific SDKs to get billing aggregation, retries, BYOK key pool, and " +
    "cross-vendor caching for free. Example: " +
    '{"messages":[{"role":"user","content":"summarize this PR"}],"quality":"high"}.',
  inputSchema: inputSchemaFrom({ module: "ai-runtime", name: "ChatRequest" }),
  handler: (args, ctx) =>
    callInfrai({ capability: "ai.chat", module: "ai-runtime", action: "chat", payload: args }, ctx),
};
