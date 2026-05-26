/**
 * Shared MCP tool definition. Mirrors what @modelcontextprotocol/sdk expects
 * from `Server.setRequestHandler('tools/list', ...)` but kept SDK-version
 * agnostic so we can swap MCP versions without touching every tool.
 */
export type InfraiToolHandler = (
  args: Record<string, unknown>,
  ctx: InfraiToolContext
) => Promise<InfraiToolResult>;

export type InfraiToolContext = {
  /** Project API key passed via env / MCP auth header. Never logged. */
  apiKey?: string;
  /** Base URL of the Infrai control plane / HTTP API. */
  baseUrl: string;
  /** Optional request id propagated to ResultMetadata.request_id. */
  requestId?: string;
};

export type InfraiToolResult = {
  /** True when the underlying SDK call returned ok=True (Conventions §2.1). */
  ok: boolean;
  /** Business payload (e.g. ChatResult, EmailSendResult, ...). */
  data?: unknown;
  /** SSOT error.code from infrai-spec/errors/registry.yaml. Transparent passthrough. */
  error?: {
    code: string;
    http_status: number;
    message: string;
    docs_url: string;
    retryable?: boolean;
    request_id?: string;
  };
};

/**
 * Structured, machine-readable examples sourced from the SSOT discovery
 * manifest (infrai-spec/discovery/manifest.json) — NOT hand-written. The `json`
 * field is the parsed sample payload (the most useful form for an MCP client
 * assembling tool args); the per-language fields are source snippets passed
 * through verbatim. Capabilities with no example carry no field at all (honest
 * omission — only a subset of 84 capabilities have any example).
 */
export type InfraiToolExamples = {
  /** Structured sample input payload (parsed from the manifest `json` string). */
  json?: Record<string, unknown>;
  python?: string;
  typescript?: string;
  go?: string;
  rust?: string;
  java?: string;
};

export type InfraiTool = {
  /** Strict "module.action" naming, e.g. "ai.chat", "email.send". */
  name: string;
  /** One-sentence + 1 few-shot example. */
  description: string;
  /** JSON Schema for the tool input — loaded from SSOT spec. */
  inputSchema: Record<string, unknown>;
  /**
   * Discovery-manifest capability id this tool maps to (the gateway capability
   * it routes through, e.g. the `ai.image.generate` facade → manifest `ai.image`).
   * Optional: when absent, discovery falls back to `name` (the ~14 facades whose
   * name already equals the manifest id, e.g. "email.send"). This is the SSOT
   * link used to source `examples` / params / errors from the manifest.
   */
  capability?: string;
  /**
   * Structured examples sourced from the discovery manifest at registration
   * time (see resolveToolExamples). Populated for tools whose backing capability
   * has an example; omitted otherwise. Surfaced to MCP clients via the tool's
   * `inputSchema.examples` (valid JSON Schema, passed through by the MCP SDK).
   */
  examples?: InfraiToolExamples;
  /** Module label used for capability grouping in MCP catalogs. */
  module:
    | "ai-runtime"
    | "comm-email"
    | "scheduling"
    | "observability"
    | "public-url"
    | "account-billing"
    // Phase-2 GA modules (DRIFT-1 extension — RCFIX-5)
    | "ai-video"
    | "sms"
    | "analytics"
    | "captcha"
    | "pdf"
    | "image-process"
    | "realtime"
    | "storage"
    | "billing"
    // Meta surface — the infrai.discover capability-introspection tool (not a
    // 14-GA business module; excluded from module-distribution counts).
    | "discovery";
  /** Server-side handler. Returns a Result-shaped envelope (never throws). */
  handler: InfraiToolHandler;
};
