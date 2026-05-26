# Example 2: sending transactional email + handling suppression

## User says
> "Send a welcome email to a new user. Don't send if they've bounced before."

## Step 1 — pre-flight: check suppression list

```
mcp__infrai__email.suppression.check({"email": "alice@example.com"})
```

If `data.suppressed === true` with `reason: "hard_bounce" | "complaint"`, **stop** — do not call `email.send`. Inform the user.

## Step 2 — send

### MCP one-shot (in chat)

```
mcp__infrai__email.send({
  "to": "alice@example.com",
  "subject": "Welcome to Acme",
  "html": "<p>Hi Alice — your account is ready.</p>",
  "mode": "default_vendor"
})
```

`mode="default_vendor"` ships from `@send.infrai.ai` — instant, no DNS setup.

### In application code (preferred for production)

```python
from infrai import infra

def send_welcome(user_email: str, name: str) -> str | None:
    # pre-flight
    sup = infra.email.suppression.check(email=user_email)
    if sup.ok and sup.data.suppressed:
        return f"skipped: {sup.data.reason}"

    res = infra.email.send(
        to=user_email,
        subject=f"Welcome to Acme, {name}",
        html=f"<p>Hi {name} — your account is ready.</p>",
        mode="default_vendor",
        idempotency_key=f"welcome:{user_email}",  # safe replay
        tags=["welcome", "onboarding"],
    )
    if not res.ok:
        if res.error.code == "INSUFFICIENT_CREDIT":
            # surface to ops, do not crash app
            log.warning("wallet empty; suggest account.topup")
        raise RuntimeError(f"{res.error.code}: {res.error.message}")
    return res.data.message_id
```

## Step 3 — confirm delivery later (optional)

```
mcp__infrai__email.status({"message_id": "em_01HX..."})
```

Returns: `queued → sent → delivered → opened/clicked`, OR `bounced` / `complained`.

## When to switch to verified_domain or BYOK

- **`mode="verified_domain"`**: branded `from:` (e.g. `noreply@acme.com`). Pro tier; needs DNS records added via `email.verify_domain`.
- **`mode="byok"`**: route through user's own Resend / SendGrid / SES. Zero Infrai markup. Configure via `account.byok.configure({"provider":"resend","module":"comm-email","api_key":"..."})`.

## Common error codes for email

| code | what to do |
|---|---|
| `SUPPRESSED_RECIPIENT` | All recipients were on the suppression list — nothing was sent. |
| `INVALID_RECIPIENT` | RFC 5322 format check failed. |
| `DOMAIN_NOT_VERIFIED` | `mode="verified_domain"` but domain isn't verified yet. Call `email.verify_domain`. |
| `CONTENT_REJECTED` | Anti-spam layer rejected; review subject / body. |
| `INSUFFICIENT_CREDIT` | Wallet empty. `account.topup` first. |
