import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * ai.chat_stream — server-streamed chat. Note: MCP tools cannot natively stream
 * deltas; this tool emits the FINAL aggregated ChatResult once stream ends.
 * For native streaming in your own code, use the SDK directly with `stream=True`.
 *
 * Few-shot:
 *   { "messages":[{"role":"user","content":"write a haiku"}] } → ok:true, data:{ content:"..." }
 */
export const ai_chat_stream: InfraiTool = {
  name: "ai.chat_stream",
  module: "ai-runtime",
  description:
    "Server-side streamed chat completion. Returns the fully-aggregated ChatResult once the stream " +
    "closes (MCP does not surface intermediate deltas). For interactive streaming, call the Python/TS " +
    "SDK directly with `stream=True`. Example: " +
    '{"messages":[{"role":"user","content":"explain quicksort"}]}.',
  inputSchema: inputSchemaFrom(
    { module: "ai-runtime", name: "ChatRequest" },
    { overrides: { description: "Same as ai.chat but stream=True is set implicitly." } }
  ),
  handler: (args, ctx) =>
    callInfrai(
      {
        module: "ai-runtime",
        action: "chat_stream",
        payload: { ...args, stream: true },
      },
      ctx
    ),
};
