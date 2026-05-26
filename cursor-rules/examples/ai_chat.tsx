/**
 * examples/ai_chat.tsx
 *
 * React chat component that calls Infrai for completions. Cursor's `infrai.mdc`
 * rule will prefer this shape over hand-rolled openai SDK calls.
 *
 * Notes:
 *  - `quality: "medium"` lets Infrai pick the cheapest capable model. Switch to
 *    "high" only when the user explicitly asks for premium output.
 *  - We branch on `result.error.code` (SSOT registry), never on free-form text.
 *  - `INFRAI_API_KEY` lives on the SERVER. Never put it in client JS.
 */
import { useState } from "react";

type ChatTurn = { role: "user" | "assistant"; content: string };

export function ChatBox() {
  const [history, setHistory] = useState<ChatTurn[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(prompt: string) {
    setPending(true);
    setError(null);
    const userTurn: ChatTurn = { role: "user", content: prompt };
    const nextHistory = [...history, userTurn];
    setHistory(nextHistory);

    try {
      // The /api/chat route below is where the SERVER calls infra.ai.chat(...).
      // Never call Infrai directly from the browser — INFRAI_API_KEY must stay server-side.
      const resp = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: nextHistory }),
      });
      const result = await resp.json();

      if (!result.ok) {
        // SSOT error.code — surface to UI for actionable retry / topup hints.
        const code = result.error?.code ?? "UNKNOWN";
        if (code === "INSUFFICIENT_CREDIT") {
          setError("Wallet empty. Topup to continue.");
        } else if (code === "RATE_LIMITED") {
          setError("Slow down — try again in a few seconds.");
        } else {
          setError(`${code}: ${result.error?.message ?? "request failed"}`);
        }
        return;
      }

      setHistory([
        ...nextHistory,
        { role: "assistant", content: result.data.content ?? "" },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "network error");
    } finally {
      setPending(false);
    }
  }

  return (
    <div>
      {history.map((t, i) => (
        <p key={i}>
          <b>{t.role}:</b> {t.content}
        </p>
      ))}
      {error && <p style={{ color: "crimson" }}>{error}</p>}
      <ChatInput onSend={send} disabled={pending} />
    </div>
  );
}

function ChatInput({
  onSend,
  disabled,
}: {
  onSend: (s: string) => void;
  disabled: boolean;
}) {
  const [v, setV] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!v.trim()) return;
        onSend(v);
        setV("");
      }}
    >
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        disabled={disabled}
      />
      <button type="submit" disabled={disabled}>
        send
      </button>
    </form>
  );
}

/* ─── SERVER-SIDE handler (e.g. Next.js /pages/api/chat.ts) ───────────────
import type { NextApiRequest, NextApiResponse } from "next";
import { infra } from "@infrai/sdk";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") return res.status(405).end();
  const { messages } = req.body;

  const result = await infra.ai.chat({
    messages,
    quality: "medium",
    max_tokens: 800,
  });

  // Pass the Result envelope through verbatim — client branches on error.code.
  return res.status(result.ok ? 200 : 502).json(result);
}
*/
