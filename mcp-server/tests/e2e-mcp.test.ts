/**
 * e2e-mcp.test.ts — MCP-protocol-level end-to-end test.
 *
 * Goal: prove that when the @infrai/mcp-server is driven over the **real MCP
 * protocol** (stdio JSON-RPC via @modelcontextprotocol/sdk Client), each tool
 * call results in a **real HTTP** request to the Infrai backend gateway and that
 * the MCP `tools/call` result correctly reflects the gateway's Result envelope.
 *
 * Two run modes:
 *   1. Real edge (CI / agent): set INFRAI_BASE_URL=http://127.0.0.1:9106 to the
 *      REAL infrai-edge gateway (start it via scripts/e2e/start-edge.sh, which
 *      runs INFRAI_ENV=test so it seeds a key + records to INFRAI_E2E_RECORD).
 *      Point INFRAI_E2E_RECORD at the same record file to get request-level
 *      assertions (Bearer + canonical body + path). The retired temporary mock
 *      gateway is gone.
 *   2. Self-contained (local `vitest run`): if INFRAI_BASE_URL is unset, this
 *      test spins up an in-process Node http mock that mirrors the edge's wire
 *      contract (Bearer auth / {ok,data,metadata} success /
 *      {ok:false,error{...}} error / X-Mock-Inject) and records every request
 *      to a temp file, so the full matrix runs with zero external deps.
 *
 * The MCP server binary under test is dist/index.js — run `npm run build` first.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createServer, type Server as HttpServer } from "node:http";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SERVER_ENTRY = resolve(__dirname, "..", "dist", "index.js");

// A well-formed Infrai project key (ifr_pk_proj_ + >=16 url-safe chars). The
// embedded mock accepts any Bearer; the real edge requires this exact shape and
// seeds it in test mode (INFRAI_TEST_PROJECT_KEY, default below).
const API_KEY = process.env.INFRAI_TEST_PROJECT_KEY ?? "ifr_pk_proj_e2e0000000000000test";

// ── recording type (mirrors python gateway record shape) ────────────────────
type Rec = {
  method: string;
  path: string;
  auth: string;
  idempotency_key: string;
  content_type: string;
  body: Record<string, unknown>;
};

// ── embedded mock gateway (fallback when no shared gateway provided) ─────────
function startEmbeddedGateway(recordPath: string): Promise<{ server: HttpServer; url: string }> {
  const idem = new Map<string, true>();
  const server = createServer((req, res) => {
    const url = req.url ?? "/";
    if (req.method === "GET" && url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ status: "ok" }));
      return;
    }
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      let body: Record<string, unknown> = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        body = { __unparsed__: raw };
      }
      const rec: Rec = {
        method: req.method ?? "",
        path: url,
        auth: (req.headers["authorization"] as string) ?? "",
        idempotency_key: (req.headers["idempotency-key"] as string) ?? "",
        content_type: (req.headers["content-type"] as string) ?? "",
        body,
      };
      writeFileSync(recordPath, JSON.stringify(rec) + "\n", { flag: "a" });

      const inject = (req.headers["x-mock-inject"] as string) ?? "";
      const auth = (req.headers["authorization"] as string) ?? "";
      if (inject === "401" || !auth.startsWith("Bearer ")) {
        res.writeHead(401, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            error: { code: "VENDOR_AUTH_ERROR", http: 401, message: "missing or invalid bearer token", retryable: false },
          })
        );
        return;
      }
      if (inject === "5xx") {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({ ok: false, error: { code: "VENDOR_DOWN", http: 503, message: "mock 5xx", retryable: true } })
        );
        return;
      }
      const cap = url.replace(/^\/v1\//, "").replace(/\?.*$/, "").replace(/\//g, ".");
      const idemKey = (req.headers["idempotency-key"] as string) ?? "";
      let replay = false;
      if (idemKey) {
        if (idem.has(idemKey)) replay = true;
        else idem.set(idemKey, true);
      }
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          ok: true,
          data: { echo: body, capability: cap },
          metadata: {
            cost_usd: 0.001,
            vendor: "mock_vendor",
            vendor_region: "western",
            markup_pct: 0.05,
            latency_ms: 3,
            request_id: "req_" + Math.random().toString(16).slice(2, 14),
            idempotent_replay: replay,
          },
        })
      );
    });
  });
  return new Promise((res2) => {
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      res2({ server, url: `http://127.0.0.1:${port}` });
    });
  });
}

// ── resolve base URL + record file (shared gateway or embedded) ──────────────
const SHARED_BASE = process.env.INFRAI_BASE_URL;
let baseUrl = "";
let recordPath = "";
let embedded: HttpServer | undefined;

// Each tools/call returns a `content[0].text` JSON envelope. Parse it.
function parseResult(r: { isError?: boolean; content?: Array<{ type: string; text?: string }> }): {
  ok: boolean;
  data?: any;
  error?: any;
} {
  const text = r.content?.[0]?.text ?? "{}";
  return JSON.parse(text);
}

function readRecords(): Rec[] {
  if (!existsSync(recordPath)) return [];
  return readFileSync(recordPath, "utf-8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Rec);
}

// MCP client bound to the built server over stdio with a given env.
async function withClient<T>(
  env: Record<string, string>,
  fn: (c: Client) => Promise<T>
): Promise<T> {
  const transport = new StdioClientTransport({
    command: "node",
    args: [SERVER_ENTRY, "--transport", "stdio"],
    env: { ...process.env, ...env } as Record<string, string>,
    stderr: "ignore",
  });
  const client = new Client({ name: "e2e-mcp", version: "0.0.1" }, { capabilities: {} });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
  }
}

beforeAll(async () => {
  if (SHARED_BASE) {
    baseUrl = SHARED_BASE;
    recordPath = process.env.INFRAI_E2E_RECORD ?? "/tmp/mcp-e2e-rec.jsonl";
  } else {
    const dir = mkdtempSync(join(tmpdir(), "mcp-e2e-"));
    recordPath = join(dir, "rec.jsonl");
    writeFileSync(recordPath, "");
    const g = await startEmbeddedGateway(recordPath);
    embedded = g.server;
    baseUrl = g.url;
  }
  // sanity: server entry must be built
  if (!existsSync(SERVER_ENTRY)) {
    throw new Error(`built server not found at ${SERVER_ENTRY} — run \`npm run build\` first`);
  }
}, 20000);

afterAll(async () => {
  if (embedded) await new Promise<void>((r) => embedded!.close(() => r()));
});

const baseEnv = () => ({ INFRAI_BASE_URL: baseUrl, INFRAI_API_KEY: API_KEY });

// ── 1. handshake + tools/list ────────────────────────────────────────────────
describe("MCP handshake + tools/list", () => {
  it("initializes and lists 56 business tools + infrai.discover = 57", async () => {
    await withClient(baseEnv(), async (c) => {
      const res = await c.listTools();
      expect(res.tools).toHaveLength(57);
      const names = res.tools.map((t) => t.name);
      expect(names).toContain("infrai.discover");
      // business tools (everything except the meta-tool) == 56
      expect(names.filter((n) => n !== "infrai.discover")).toHaveLength(56);
      for (const t of res.tools) {
        expect(typeof t.name).toBe("string");
        expect(typeof t.description).toBe("string");
        expect(t.inputSchema).toBeTruthy();
      }
    });
  });

  it("surfaces a structured example in inputSchema.examples over the wire", async () => {
    await withClient(baseEnv(), async (c) => {
      const res = await c.listTools();
      const email = res.tools.find((t) => t.name === "email.send")!;
      const examples = (email.inputSchema as { examples?: unknown[] }).examples;
      // The machine-readable sample payload rides on the tool's inputSchema and
      // survives the real MCP tools/list serialization.
      expect(Array.isArray(examples)).toBe(true);
      expect(examples![0]).toMatchObject({ to: "alice@example.com" });
    });
  });

  it("covers all 14 GA modules (one representative tool each) and excludes deploy/db/auth", async () => {
    await withClient(baseEnv(), async (c) => {
      const names = new Set((await c.listTools()).tools.map((t) => t.name));
      const required = [
        "ai.chat", // ai-runtime
        "ai.video.generate", // ai-video
        "email.send", // comm-email
        "sms.send", // sms
        "cron.schedule", // scheduling
        "error.capture", // observability
        "analytics.track", // analytics
        "captcha.verify", // captcha
        "pdf.generate_from_html", // pdf
        "image_process.resize", // image-process
        "realtime.publish", // realtime
        "storage.put_url", // storage
        "billing.charge.create", // billing
        "public_url.enable", // public-url
        "account.whoami", // account-billing
      ];
      for (const n of required) expect(names, `missing tool ${n}`).toContain(n);
      // archived modules must NOT be exposed
      for (const n of [...names]) {
        expect(n.startsWith("deploy.")).toBe(false);
        expect(n.startsWith("db.")).toBe(false);
        expect(n.startsWith("auth.")).toBe(false);
      }
    });
  });
});

// ── 2. tools/call per GA module → real HTTP ──────────────────────────────────
// [toolName, args, expectedRecordedPath, expectedMethod]
// Canonical paths from infrai-spec/gateway/routes.json (DRIFT-MCP-PATH fixed):
// the MCP proxy now resolves URLs via routes.json by capability, identical to
// the 5 SDKs — business-namespace paths, NOT /v1/{module-slug}/{action}.
const CALL_MATRIX: Array<[string, Record<string, unknown>, string, string]> = [
  ["ai.chat", { messages: [{ role: "user", content: "hi" }] }, "/v1/ai/chat", "POST"],
  ["ai.video.generate", { prompt: "a city at dusk" }, "/v1/video/generate", "POST"],
  ["email.send", { to: "alice@example.com", subject: "Hi", html: "<p>hi</p>" }, "/v1/email/send", "POST"],
  ["sms.send", { to: "+14155550100", body: "code 123456" }, "/v1/sms/send", "POST"],
  [
    "cron.schedule",
    { cron_expr: "0 9 * * 1", task_type: "http_url", task_url: "https://api.acme.com/weekly" },
    "/v1/scheduling/cron",
    "POST",
  ],
  [
    "error.capture",
    { exception: { type: "ValueError", message: "bad input" }, level: "error" },
    "/v1/observability/errors",
    "POST",
  ],
  ["analytics.track", { event: "checkout", distinct_id: "user_42" }, "/v1/analytics/track", "POST"],
  ["captcha.verify", { token: "tok_abc" }, "/v1/captcha/verify", "POST"],
  ["pdf.generate_from_html", { html: "<h1>Invoice</h1>" }, "/v1/pdf/generate", "POST"],
  ["image_process.resize", { image: "https://x/p.jpg", width: 800 }, "/v1/image/process", "POST"],
  ["realtime.publish", { channel: "room-42", event: "message", data: { text: "hi" } }, "/v1/realtime/publish", "POST"],
  // Key has no slash: the real edge's {key} path param is a single segment, so
  // an encoded-slash key (uploads%2Fp.jpg) would not match its route. A flat key
  // exercises the same canonical presign route cleanly.
  ["storage.put_url", { bucket_id: "bkt_42", key: "photo.jpg" }, "/v1/storage/buckets/bkt_42/objects/photo.jpg/presign", "POST"],
  [
    "billing.charge.create",
    { customer_id: "cus_42", amount: 1999, currency: "usd" },
    "/v1/billing/charges",
    "POST",
  ],
  ["public_url.enable", { local_port: 3000 }, "/v1/public-url", "POST"],
  ["account.whoami", {}, "/v1/account", "GET"],
];

describe("MCP tools/call → real HTTP per GA module", () => {
  for (const [name, args, expectedPath, expectedMethod] of CALL_MATRIX) {
    it(`${name} triggers real HTTP ${expectedMethod} ${expectedPath} and returns ok envelope`, async () => {
      const before = readRecords().length;
      const result = await withClient(baseEnv(), async (c) =>
        parseResult(await c.callTool({ name, arguments: args }))
      );

      // MCP result reflects gateway Result envelope.
      expect(result.ok, `tool ${name} should return ok=true; got ${JSON.stringify(result)}`).toBe(true);
      expect(result.data).toBeTruthy();

      // A real HTTP request reached the gateway and was recorded.
      const recs = readRecords();
      expect(recs.length).toBeGreaterThan(before);
      // Find the record matching this tool's expected path (latest wins).
      const mine = [...recs].reverse().find((r) => r.path === expectedPath);
      expect(mine, `no recorded request to ${expectedPath} for ${name}`).toBeTruthy();
      if (!mine) return;
      expect(mine.method).toBe(expectedMethod);
      // Bearer header carried through.
      expect(mine.auth).toBe(`Bearer ${API_KEY}`);
      // POST bodies are JSON; GET carries no content-type.
      if (expectedMethod === "POST") {
        expect(mine.content_type).toContain("application/json");
        expect(typeof mine.body).toBe("object");
      }
    });
  }
});

// ── 3. input-schema validation: bad args are rejected before HTTP ────────────
describe("MCP input-schema validation", () => {
  it("rejects bad args (wrong type) with INVALID_ARGUMENT and makes NO HTTP call", async () => {
    // Use an isolated tool/path so we can assert zero new HTTP records cleanly.
    // image_process.resize requires `width` to be integer>=1; pass a string.
    const beforeResize = readRecords().filter((r) => r.path === "/v1/image/process").length;
    const result = await withClient(baseEnv(), async (c) =>
      parseResult(
        await c.callTool({
          name: "image_process.resize",
          arguments: { image: "https://x/p.jpg", width: "huge" },
        })
      )
    );
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("INVALID_ARGUMENT");
    expect(result.error?.http_status).toBe(400);
    // schema failure happens in-process — no request should reach the gateway.
    const afterResize = readRecords().filter((r) => r.path === "/v1/image/process").length;
    expect(afterResize).toBe(beforeResize);
  });

  it("rejects missing required field with INVALID_ARGUMENT", async () => {
    const result = await withClient(baseEnv(), async (c) =>
      // email.send requires `to`
      parseResult(await c.callTool({ name: "email.send", arguments: { subject: "x" } }))
    );
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("INVALID_ARGUMENT");
  });

  it("returns TOOL_NOT_FOUND for an unknown tool", async () => {
    const result = await withClient(baseEnv(), async (c) =>
      parseResult(await c.callTool({ name: "does.not.exist", arguments: {} }))
    );
    expect(result.ok).toBe(false);
    expect(result.error?.code).toBe("TOOL_NOT_FOUND");
  });
});

// ── infrai.discover meta-tool over the real MCP protocol (LIVE-FIRST) ─────────
//
// discover is now live-first: it GETs /v1/discovery* from the edge first. The
// embedded gateway in this test is a generic echo mock — it does NOT serve the
// discovery wire shape (no `capabilities[]` / no `id`), so a live attempt
// "succeeds" at the HTTP layer but parses as not-a-discovery-doc → the handler
// falls back to the vendored static manifest, labelled "static-fallback". The
// real edge (INFRAI_BASE_URL set in CI) would return the live shape →
// "live". Either way the stable shape below is served. The dedicated live-path
// and unreachable-path unit tests (with a mocked transport) live in test_tools.ts.
describe("MCP infrai.discover meta-tool (live-first)", () => {
  it("lists capabilities with no args (queries the edge first, then serves a usable catalogue)", async () => {
    const before = readRecords().length;
    const result = await withClient(baseEnv(), async (c) =>
      parseResult(await c.callTool({ name: "infrai.discover", arguments: {} }))
    );
    expect(result.ok).toBe(true);
    expect(["live", "static-fallback"]).toContain(result.data.source);
    expect(result.data.count).toBeGreaterThan(0);
    const ids = new Set(result.data.capabilities.map((x: { id: string }) => x.id));
    expect(ids.has("email.send")).toBe(true);
    // live-first: it DID attempt the edge (a GET /v1/discovery was recorded),
    // unless a real edge is configured with its own recording semantics.
    if (!SHARED_BASE) {
      const recs = readRecords().slice(before);
      expect(recs.some((r) => r.method === "GET" && r.path.startsWith("/v1/discovery"))).toBe(true);
    }
  });

  it("forces the static manifest with offline:true (no edge call)", async () => {
    const before = readRecords().length;
    const result = await withClient(baseEnv(), async (c) =>
      parseResult(await c.callTool({ name: "infrai.discover", arguments: { offline: true } }))
    );
    expect(result.ok).toBe(true);
    expect(result.data.source).toBe("static");
    expect(result.data.count).toBeGreaterThan(0);
    // offline → made NO HTTP call to the gateway.
    if (!SHARED_BASE) expect(readRecords().length).toBe(before);
  });

  it("returns params + examples + errors for email.send (stable shape, any source)", async () => {
    const result = await withClient(baseEnv(), async (c) =>
      parseResult(
        await c.callTool({ name: "infrai.discover", arguments: { capability: "email.send" } })
      )
    );
    expect(result.ok).toBe(true);
    expect(["live", "static-fallback"]).toContain(result.data.source);
    const cap = result.data.capability;
    expect(cap.id).toBe("email.send");
    expect(cap.method).toBe("POST");
    expect(cap.path).toBe("/v1/email/send");
    expect(Object.keys(cap.params).length).toBeGreaterThan(0);
    expect(cap.examples.json).toMatchObject({ to: "alice@example.com" });
    expect(Array.isArray(cap.errors)).toBe(true);
    expect(cap.errors.length).toBeGreaterThan(0);
  });
});

// ── 4. error path: upstream 5xx / 401 → structured error, no crash ───────────
//
// The proxy sets its own request headers (it never emits X-Mock-Inject), so we
// cannot ask the shared gateway to inject a 5xx for a normal call. Instead we
// stand up a tiny always-5xx server and point the MCP server at it: this proves
// the proxy maps an upstream 5xx Result envelope into a structured MCP error
// without crashing — in both shared-gateway and self-contained modes.
describe("MCP error passthrough (no crash)", () => {
  it("upstream 5xx surfaces as a structured error envelope (no throw)", async () => {
    const errServer = createServer((req, res) => {
      let raw = "";
      req.on("data", (c) => (raw += c));
      req.on("end", () => {
        res.writeHead(503, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            ok: false,
            error: { code: "VENDOR_DOWN", http: 503, message: "mock 5xx", retryable: true },
          })
        );
      });
    });
    const errUrl = await new Promise<string>((r) =>
      errServer.listen(0, "127.0.0.1", () => {
        const a = errServer.address();
        r(`http://127.0.0.1:${typeof a === "object" && a ? a.port : 0}`);
      })
    );
    try {
      const result = await withClient(
        { INFRAI_BASE_URL: errUrl, INFRAI_API_KEY: API_KEY } as Record<string, string>,
        async (c) => parseResult(await c.callTool({ name: "ai.chat", arguments: { messages: [{ role: "user", content: "hi" }] } }))
      );
      expect(result.ok).toBe(false);
      expect(result.error).toBeTruthy();
      expect(result.error.code).toBe("VENDOR_DOWN");
      expect(result.error.http_status ?? result.error.http).toBe(503);
    } finally {
      await new Promise<void>((r) => errServer.close(() => r()));
    }
  });

  it("missing API key → upstream 401 surfaces as structured error (server does not crash)", async () => {
    // Drive the server with NO INFRAI_API_KEY so the proxy sends no Bearer and
    // the gateway returns its canonical 401 error envelope.
    const result = await withClient({ INFRAI_BASE_URL: baseUrl } as Record<string, string>, async (c) =>
      parseResult(await c.callTool({ name: "ai.chat", arguments: { messages: [{ role: "user", content: "hi" }] } }))
    );
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    // gateway canonical 401 code is VENDOR_AUTH_ERROR; proxy passes it through.
    expect(result.error.http_status ?? result.error.http).toBe(401);
  });
});
