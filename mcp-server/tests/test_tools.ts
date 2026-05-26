/**
 * test_tools.ts — registry sanity + schema validation.
 *
 * What we verify:
 *   1. ALL_TOOLS has exactly 56 entries (33 Phase-1 core + 23 GA extension).
 *   2. Tool names follow strict "module.action" / "module.sub.action" lowercase format.
 *   3. Every tool name is unique.
 *   4. Every tool's inputSchema compiles under ajv (strict:false to allow SSOT quirks).
 *   5. SSOT-derived tools accept a happy-path example (smoke test).
 *   6. Module distribution matches Wave 5 core + RCFIX-5 14-GA extension.
 *   7. All 14 GA modules are represented (no GA module missing from MCP).
 */
import { afterEach, describe, expect, it } from "vitest";
import Ajv from "ajv";
import addFormats from "ajv-formats";

import { ALL_TOOLS, getTool, toolNames, businessTools } from "../src/tools/_registry.js";

const ajv = new Ajv({ allErrors: true, strict: false, useDefaults: true });
addFormats(ajv);

describe("infrai mcp registry", () => {
  it("contains exactly 56 business tools + 1 discover meta-tool = 57", () => {
    expect(businessTools()).toHaveLength(56);
    expect(ALL_TOOLS).toHaveLength(57);
    expect(getTool("infrai.discover")).toBeDefined();
  });

  it("has unique names", () => {
    const names = toolNames();
    const set = new Set(names);
    expect(set.size).toBe(names.length);
  });

  it("uses strict module.action naming", () => {
    const pat = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,3}$/;
    for (const t of ALL_TOOLS) {
      expect(t.name, `tool '${t.name}' must match ${pat}`).toMatch(pat);
    }
  });

  it("provides a one-sentence-or-longer description with an example", () => {
    for (const t of ALL_TOOLS) {
      expect(t.description.length).toBeGreaterThanOrEqual(40);
      expect(t.description.toLowerCase()).toContain("example");
    }
  });

  it("attaches a module label that matches the wave-5 core + GA extension plan", () => {
    const counts: Record<string, number> = {};
    for (const t of businessTools()) counts[t.module] = (counts[t.module] ?? 0) + 1;
    // Phase-1 core
    expect(counts["ai-runtime"]).toBe(4);
    expect(counts["comm-email"]).toBe(4);
    expect(counts["scheduling"]).toBe(10);
    expect(counts["observability"]).toBe(8);
    expect(counts["public-url"]).toBe(3);
    expect(counts["account-billing"]).toBe(4);
    // Phase-2 GA extension (RCFIX-5)
    expect(counts["ai-video"]).toBe(2);
    expect(counts["sms"]).toBe(2);
    expect(counts["analytics"]).toBe(2);
    expect(counts["captcha"]).toBe(2);
    expect(counts["pdf"]).toBe(3);
    expect(counts["image-process"]).toBe(3);
    expect(counts["realtime"]).toBe(3);
    expect(counts["storage"]).toBe(3);
    expect(counts["billing"]).toBe(3);
  });

  it("covers all 14 GA modules (no GA module missing from MCP)", () => {
    // Map MCP module labels → the 14-GA module id they satisfy.
    const labelToGa: Record<string, string> = {
      "ai-runtime": "ai.runtime",
      "ai-video": "ai.video",
      "comm-email": "infra.email",
      sms: "infra.sms",
      scheduling: "infra.scheduling",
      observability: "infra.error",
      analytics: "infra.analytics",
      captcha: "infra.captcha",
      pdf: "infra.pdf",
      "image-process": "infra.image_process",
      realtime: "infra.realtime",
      storage: "infra.storage",
      billing: "infra.billing",
      "public-url": "infra.public_url",
      // account-billing is the account/entry surface, not a 14-GA module.
    };
    const present = new Set<string>();
    for (const t of businessTools()) {
      const ga = labelToGa[t.module];
      if (ga) present.add(ga);
    }
    const ga14 = [
      "ai.runtime",
      "ai.video",
      "infra.email",
      "infra.sms",
      "infra.scheduling",
      "infra.error",
      "infra.analytics",
      "infra.captcha",
      "infra.pdf",
      "infra.image_process",
      "infra.realtime",
      "infra.storage",
      "infra.billing",
      "infra.public_url",
    ];
    expect(present.size).toBe(14);
    for (const m of ga14) {
      expect(present.has(m), `GA module '${m}' must be exposed via MCP`).toBe(true);
    }
  });

  it("compiles every inputSchema under ajv", () => {
    for (const t of ALL_TOOLS) {
      expect(() => ajv.compile(t.inputSchema), `compile ${t.name}`).not.toThrow();
    }
  });

  it("exposes getTool() by name", () => {
    expect(getTool("ai.chat")).toBeDefined();
    expect(getTool("email.send")).toBeDefined();
    expect(getTool("nonexistent.tool")).toBeUndefined();
  });
});

describe("infrai mcp schemas — happy path", () => {
  // (toolName, valid payload) — must satisfy the SSOT schema.
  const cases: Array<[string, Record<string, unknown>]> = [
    ["ai.chat", { messages: [{ role: "user", content: "hi" }] }],
    [
      "ai.image.generate",
      { prompt: "a corgi astronaut", size: "1024x1024", n: 1 },
    ],
    ["ai.embed.create", { input: ["hello", "world"] }],
    [
      "email.send",
      { to: "alice@example.com", subject: "hi", html: "<p>hi</p>" },
    ],
    ["email.status", { message_id: "em_01HX2K9QVNBT8WJ7ABCDEFGHIJK" }],
    [
      "cron.schedule",
      {
        cron_expr: "0 9 * * 1",
        task_type: "http_url",
        task_url: "https://api.acme.com/weekly",
      },
    ],
    ["cron.list", { status: "active", limit: 50 }],
    ["queue.publish", { queue: "orders", payload: { id: "o_1" } }],
    [
      "webhook.send",
      { url: "https://api.acme.com/hook", payload: { event: "x" } },
    ],
    ["flag.is_enabled", { key: "new_checkout" }],
    [
      "error.capture",
      { exception: { type: "ValueError", message: "bad input" } },
    ],
    ["public_url.enable", { local_port: 3000 }],
    [
      "public_url.upload",
      { filename: "x.txt", content_base64: "aGVsbG8=" },
    ],
    ["account.activate", { project_name: "my-test" }],
    ["account.whoami", {}],
    [
      "account.topup",
      { amount: 50, currency: "USD", payment_method: "stripe" },
    ],
    // ── Phase-2 GA extension (RCFIX-5) ──────────────────────────────────────
    ["ai.video.generate", { prompt: "a timelapse of a city skyline at dusk" }],
    ["ai.video.status", { job_id: "vid_01HX2K9QVNBT8WJ7ABCDEFGHIJK" }],
    ["sms.send", { to: "+14155550100", body: "Your code is 123456" }],
    ["sms.status", { message_id: "sms_01HX2K9QVNBT8WJ7ABCDEFGHIJK" }],
    [
      "analytics.track",
      { event: "checkout_completed", distinct_id: "user_42", properties: { amount: 19.99 } },
    ],
    [
      "analytics.query.events",
      { since: "2026-05-01T00:00:00Z", until: "2026-05-25T00:00:00Z", limit: 100 },
    ],
    ["captcha.verify", { token: "client-captcha-token", remoteip: "203.0.113.5" }],
    ["captcha.create_widget", { vendor: "turnstile", sitekey_label: "checkout" }],
    ["pdf.generate_from_html", { html: "<h1>Invoice #42</h1>", page_size: "A4" }],
    ["pdf.parse", { url: "https://example.com/report.pdf", pages: [1, 5] }],
    ["pdf.ocr", { url: "https://example.com/scan.pdf", lang: "auto" }],
    ["image_process.resize", { image: "https://example.com/p.jpg", width: 800 }],
    ["image_process.watermark", { image: "https://example.com/p.jpg", text: "© Infrai" }],
    [
      "image_process.pipeline",
      { image: "https://example.com/p.jpg", ops: [{ op: "resize", params: { width: 800 } }] },
    ],
    ["realtime.publish", { channel: "room-42", event: "message", data: { text: "hi" } }],
    ["realtime.token.issue", { client_id: "user_42", channels: ["room-42"] }],
    ["realtime.channel.create", { name: "room-42", type: "presence" }],
    ["storage.put_url", { bucket_id: "bkt_42", key: "uploads/p.jpg" }],
    ["storage.get_url", { bucket_id: "bkt_42", key: "uploads/p.jpg" }],
    ["storage.list", { bucket_id: "bkt_42", prefix: "uploads/" }],
    ["billing.customer.create", { email: "alice@example.com", name: "Alice" }],
    [
      "billing.charge.create",
      { customer_id: "cus_42", amount: 1999, currency: "usd", description: "Pro" },
    ],
    [
      "billing.subscription.create",
      { customer_id: "cus_42", plan_id: "plan_pro", trial_days: 14 },
    ],
  ];

  for (const [name, payload] of cases) {
    it(`${name} accepts happy-path payload`, () => {
      const tool = getTool(name);
      expect(tool, `tool '${name}' must exist`).toBeDefined();
      const validate = ajv.compile(tool!.inputSchema);
      const ok = validate(payload);
      if (!ok) {
        // eslint-disable-next-line no-console
        console.error(`${name} validation errors:`, validate.errors);
      }
      expect(ok).toBe(true);
    });
  }
});

describe("infrai mcp schemas — rejects bad input", () => {
  it("ai.chat rejects empty messages", () => {
    const tool = getTool("ai.chat")!;
    const validate = ajv.compile(tool.inputSchema);
    expect(validate({ messages: [] })).toBe(false);
  });

  it("email.send rejects missing 'to'", () => {
    const tool = getTool("email.send")!;
    const validate = ajv.compile(tool.inputSchema);
    expect(validate({ subject: "no recipient" })).toBe(false);
  });

  it("flag.is_enabled rejects bad key pattern", () => {
    const tool = getTool("flag.is_enabled")!;
    const validate = ajv.compile(tool.inputSchema);
    expect(validate({ key: "UPPERCASE_NOT_ALLOWED" })).toBe(false);
  });

  it("account.topup rejects amount below 0.5", () => {
    const tool = getTool("account.topup")!;
    const validate = ajv.compile(tool.inputSchema);
    expect(
      validate({ amount: 0.1, currency: "USD", payment_method: "stripe" })
    ).toBe(false);
  });
});

describe("infrai mcp — structured examples from the SSOT manifest", () => {
  it("attaches a structured example (json) to a tool whose capability has one", () => {
    const tool = getTool("email.send")!;
    expect(tool.examples, "email.send should carry manifest examples").toBeTruthy();
    expect(tool.examples!.json).toBeTruthy();
    // sourced from the manifest, not hand-written
    expect(tool.examples!.json).toMatchObject({ to: "alice@example.com" });
  });

  it("embeds the structured example into inputSchema.examples (MCP-legal place)", () => {
    const tool = getTool("email.send")!;
    const examples = (tool.inputSchema as { examples?: unknown[] }).examples;
    expect(Array.isArray(examples)).toBe(true);
    expect(examples!.length).toBeGreaterThanOrEqual(1);
    // the embedded example must itself validate against the tool's own schema
    const validate = ajv.compile(tool.inputSchema);
    expect(validate(examples![0])).toBe(true);
  });

  it("resolves examples via the facade→capability link (resize → image.process)", () => {
    const tool = getTool("image_process.resize")!;
    expect(tool.capability).toBe("image.process");
    expect(tool.examples, "resize should inherit image.process example").toBeTruthy();
  });

  it("honestly omits examples for tools whose capability has none", () => {
    const tool = getTool("flag.is_enabled")!;
    expect(tool.examples).toBeUndefined();
    expect((tool.inputSchema as { examples?: unknown[] }).examples).toBeUndefined();
  });

  it("sets a capability id on every business tool (defaulting to its name)", () => {
    for (const t of businessTools()) {
      expect(typeof t.capability, `tool ${t.name} must carry a capability`).toBe("string");
    }
  });
});

// ── infrai.discover meta-tool: static (offline) shape ────────────────────────
//
// These assert the STABLE shape served from the vendored manifest. We force
// `{ offline: true }` so they never touch the network and are deterministic —
// the static manifest is the fallback layer and its shape is contract.
describe("infrai.discover meta-tool — static (offline:true)", () => {
  const discover = () => getTool("infrai.discover")!;
  const ctx = { baseUrl: "http://unused.local" };

  it("is registered with the discovery module and a no-API-key handler", () => {
    expect(discover()).toBeDefined();
    expect(discover().module).toBe("discovery");
  });

  it("lists the full capability catalogue when called with offline:true", async () => {
    const res = await discover().handler({ offline: true }, ctx);
    expect(res.ok).toBe(true);
    const data = res.data as {
      source: string;
      count: number;
      version: string;
      capabilities: Array<{ id: string }>;
    };
    expect(data.source).toBe("static");
    expect(data.version).toBeTruthy();
    expect(data.count).toBeGreaterThan(0);
    expect(data.capabilities.length).toBe(data.count);
    const ids = new Set(data.capabilities.map((c) => c.id));
    expect(ids.has("email.send")).toBe(true);
  });

  it("filters the catalogue by module (offline)", async () => {
    const res = await discover().handler({ module: "comm-email", offline: true }, ctx);
    expect(res.ok).toBe(true);
    const data = res.data as { source: string; capabilities: Array<{ id: string; module: string }> };
    expect(data.source).toBe("static");
    expect(data.capabilities.length).toBeGreaterThan(0);
    for (const c of data.capabilities) expect(c.module).toBe("comm-email");
  });

  it("returns params + examples + errors + summary for email.send (offline)", async () => {
    const res = await discover().handler({ capability: "email.send", offline: true }, ctx);
    expect(res.ok).toBe(true);
    expect((res.data as { source: string }).source).toBe("static");
    const cap = (res.data as { capability: Record<string, unknown> }).capability;
    expect(cap.id).toBe("email.send");
    expect(cap.method).toBe("POST");
    expect(cap.path).toBe("/v1/email/send");
    // params is a JSON Schema object
    expect(Object.keys(cap.params as object).length).toBeGreaterThan(0);
    expect((cap.params as { type?: string }).type).toBe("object");
    // examples present and structured
    expect((cap.examples as { json?: unknown }).json).toMatchObject({ to: "alice@example.com" });
    // errors over-set present
    expect(Array.isArray(cap.errors)).toBe(true);
    expect((cap.errors as string[]).length).toBeGreaterThan(0);
  });

  it("resolves a capability passed by MCP facade name (image_process.resize, offline)", async () => {
    const res = await discover().handler({ capability: "image_process.resize", offline: true }, ctx);
    expect(res.ok).toBe(true);
    const cap = (res.data as { capability: { id: string } }).capability;
    expect(cap.id).toBe("image.process");
  });

  it("returns null examples (not fabricated) for a capability with no example (offline)", async () => {
    // observability.flag.is_enabled exists in the manifest but ships no example.
    const res = await discover().handler(
      { capability: "observability.flag.is_enabled", offline: true },
      ctx
    );
    expect(res.ok).toBe(true);
    const cap = (res.data as { capability: { examples: unknown } }).capability;
    expect(cap.examples).toBeNull();
  });

  it("returns TOOL_NOT_FOUND for an unknown capability (offline)", async () => {
    const res = await discover().handler({ capability: "does.not.exist", offline: true }, ctx);
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe("TOOL_NOT_FOUND");
  });
});

// ── infrai.discover meta-tool: LIVE-FIRST + static fallback ──────────────────
//
// The handler queries the edge meta-endpoints FIRST via global `fetch` (the same
// client the proxy uses) and only falls back to the static manifest on an
// unreachable edge. We mock global `fetch` so these tests never require a
// running edge: one mock returns a live detail with a SPECIFIC vendor enum
// (asserts source:"live" + the current vendors), the other simulates the edge
// being down (asserts source:"static-fallback").
describe("infrai.discover meta-tool — live-first / fallback", () => {
  const discover = () => getTool("infrai.discover")!;
  const ctx = { baseUrl: "https://edge.test", apiKey: "ifr_pk_proj_test0000000000000000" };
  const realFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  function jsonResponse(status: number, body: unknown): Response {
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }

  it("returns the LIVE detail (current vendor enum) for a capability with source:'live'", async () => {
    const calls: string[] = [];
    // Live payload: vendors currently usable + params with a LIVE vendor enum
    // the static manifest could never carry. examples/errors omitted on the
    // wire → must be merged from the static manifest.
    globalThis.fetch = (async (url: string | URL, init?: RequestInit) => {
      calls.push(String(url));
      // public endpoint, but the key should be forwarded when present
      const auth = (init?.headers as Record<string, string>)?.["Authorization"];
      expect(auth).toBe("Bearer ifr_pk_proj_test0000000000000000");
      return jsonResponse(200, {
        id: "email.send",
        module: "comm-email",
        namespace: "email",
        action: "send",
        method: "POST",
        path: "/v1/email/send",
        idempotent: true,
        available: true,
        vendors: ["resend", "ses"],
        regions: ["western"],
        params: {
          type: "object",
          properties: { vendor: { type: ["string", "null"], enum: ["resend", "ses"] } },
        },
        errors: [],
        examples: {},
        models_tracked: false,
      });
    }) as typeof fetch;

    const res = await discover().handler({ capability: "email.send" }, ctx);
    expect(res.ok).toBe(true);
    expect((res.data as { source: string }).source).toBe("live");
    expect(calls[0]).toBe("https://edge.test/v1/discovery/email.send");
    const cap = (res.data as { capability: Record<string, unknown> }).capability;
    // LIVE dynamic state
    expect(cap.available).toBe(true);
    expect(cap.vendors).toEqual(["resend", "ses"]);
    // the params 'vendor' enum is the CURRENT vendor list
    const vendorProp = (cap.params as { properties: { vendor: { enum: string[] } } }).properties.vendor;
    expect(vendorProp.enum).toEqual(["resend", "ses"]);
    // examples + errors were merged from the static manifest (live omitted them)
    expect((cap.examples as { json?: unknown }).json).toMatchObject({ to: "alice@example.com" });
    expect((cap.errors as string[]).length).toBeGreaterThan(0);
  });

  it("lists LIVE capabilities with vendors when called with no args (source:'live')", async () => {
    globalThis.fetch = (async (url: string | URL) => {
      expect(String(url)).toBe("https://edge.test/v1/discovery");
      return jsonResponse(200, {
        version: "v1",
        generated_at: "2026-05-26T00:00:00Z",
        capabilities: [
          {
            id: "email.send",
            module: "comm-email",
            namespace: "email",
            method: "POST",
            path: "/v1/email/send",
            available: true,
            regions: ["western"],
            vendors: ["resend"],
          },
        ],
      });
    }) as typeof fetch;

    const res = await discover().handler({}, ctx);
    expect(res.ok).toBe(true);
    const data = res.data as {
      source: string;
      capabilities: Array<{ id: string; vendors: string[]; available: boolean }>;
    };
    expect(data.source).toBe("live");
    expect(data.capabilities[0].id).toBe("email.send");
    expect(data.capabilities[0].vendors).toEqual(["resend"]);
    expect(data.capabilities[0].available).toBe(true);
  });

  it("accepts an { ok, data } envelope from the edge (defensive)", async () => {
    globalThis.fetch = (async () =>
      jsonResponse(200, {
        ok: true,
        data: {
          id: "email.send",
          module: "comm-email",
          namespace: "email",
          action: "send",
          method: "POST",
          path: "/v1/email/send",
          idempotent: true,
          available: true,
          vendors: ["resend"],
          regions: ["western"],
          params: {},
          errors: [],
          examples: {},
          models_tracked: false,
        },
      })) as typeof fetch;

    const res = await discover().handler({ capability: "email.send" }, ctx);
    expect(res.ok).toBe(true);
    expect((res.data as { source: string }).source).toBe("live");
    const cap = (res.data as { capability: { vendors: string[] } }).capability;
    expect(cap.vendors).toEqual(["resend"]);
  });

  it("falls back to the static manifest with source:'static-fallback' when the edge is unreachable", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed: ECONNREFUSED");
    }) as typeof fetch;

    const res = await discover().handler({ capability: "email.send" }, ctx);
    expect(res.ok).toBe(true);
    const data = res.data as { source: string; note: string; capability: Record<string, unknown> };
    expect(data.source).toBe("static-fallback");
    expect(data.note).toMatch(/edge unreachable/i);
    // stable shape still served from the manifest
    expect(data.capability.id).toBe("email.send");
    expect((data.capability.examples as { json?: unknown }).json).toMatchObject({
      to: "alice@example.com",
    });
  });

  it("falls back on a non-2xx edge response (list view)", async () => {
    globalThis.fetch = (async () => jsonResponse(500, { ok: false, error: { message: "boom" } })) as typeof fetch;
    const res = await discover().handler({}, ctx);
    expect(res.ok).toBe(true);
    expect((res.data as { source: string }).source).toBe("static-fallback");
    expect((res.data as { count: number }).count).toBeGreaterThan(0);
  });

  it("still returns TOOL_NOT_FOUND when the edge is down and the capability is unknown", async () => {
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const res = await discover().handler({ capability: "does.not.exist" }, ctx);
    expect(res.ok).toBe(false);
    expect(res.error?.code).toBe("TOOL_NOT_FOUND");
  });
});
