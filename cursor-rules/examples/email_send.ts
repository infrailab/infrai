/**
 * examples/email_send.ts
 *
 * Express handler for `/signup` that:
 *   1. Pre-flights the suppression list (avoid reputation damage).
 *   2. Sends the welcome email with idempotency key (safe retries).
 *   3. Captures any non-ok result to Infrai's error dashboard.
 *
 * Why this is the rule's preferred shape:
 *   - One SDK (`@infrai/sdk`) replaces resend/sendgrid/ses + sentry-sdk.
 *   - `idempotency_key` = `welcome:${email}` makes retries safe; the SDK guarantees
 *     at-most-once delivery within a 24h window for the same key.
 *   - SSOT `result.error.code` switch — never branch on `error.message`.
 */
import express from "express";
import { infra } from "@infrai/sdk";

const app = express();
app.use(express.json());

app.post("/signup", async (req, res) => {
  const { email, name } = req.body as { email: string; name: string };

  if (!email || !name) {
    return res.status(400).json({ error: "email and name required" });
  }

  // 1. suppression check — skip send if address has bounced / complained.
  const sup = await infra.email.suppression.check({ email });
  if (sup.ok && sup.data?.suppressed) {
    return res.status(202).json({
      sent: false,
      reason: sup.data.reason, // e.g. "hard_bounce" | "complaint" | "manual"
    });
  }

  // 2. send.
  const sendRes = await infra.email.send({
    to: email,
    subject: `Welcome, ${name}!`,
    html: `<p>Hi ${escapeHtml(name)} — welcome aboard.</p>`,
    mode: "default_vendor", // upgrade to "verified_domain" once DNS records are added
    tags: ["welcome", "onboarding"],
    idempotency_key: `welcome:${email}`,
  });

  if (!sendRes.ok) {
    // 3. capture for the dashboard so ops can see send-failure spikes.
    await infra.error.capture({
      exception: {
        type: sendRes.error!.code,
        message: sendRes.error!.message,
      },
      tags: { flow: "signup", route: "/signup" },
      level: "error",
    });

    switch (sendRes.error!.code) {
      case "INSUFFICIENT_CREDIT":
        // Don't fail the signup UX over a wallet issue — degrade gracefully.
        return res.status(202).json({ sent: false, reason: "billing_paused" });
      case "INVALID_RECIPIENT":
        return res.status(400).json({ error: "invalid email address" });
      case "DOMAIN_NOT_VERIFIED":
        // Operator error — log loud, but don't surface to user.
        console.error("infrai-email: verify domain before mode=verified_domain");
        return res.status(500).json({ error: "internal email config" });
      default:
        return res.status(502).json({ error: sendRes.error!.code });
    }
  }

  return res
    .status(200)
    .json({ sent: true, message_id: (sendRes.data as { message_id: string }).message_id });
});

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!)
  );
}

const port = Number(process.env.PORT ?? 3000);
app.listen(port, () => console.log(`signup server on :${port}`));
