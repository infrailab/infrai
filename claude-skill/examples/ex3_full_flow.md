# Example 3: end-to-end flow — activate → send → schedule → capture errors

A realistic "new project" walkthrough that exercises 5 of Infrai's 6 modules.

## Scenario

> User: "I'm building a daily newsletter SaaS. I need to (a) onboard users with a welcome email, (b) send the daily digest at 09:00 UTC, (c) gate the new editor behind a feature flag, (d) capture any send failures to a dashboard."

## Step 1 — bootstrap the account (one time, idempotent)

```
mcp__infrai__account.activate({"project_name": "daily-newsletter"})
```

Returns:
```json
{
  "ok": true,
  "data": {
    "account_id": "acct_anon_01HX...",
    "project_id": "proj_01HX...",
    "primary_api_key": "ifr_pk_proj_01HX...",
    "trial_credit_usd": 5
  }
}
```

**Tell the user**: persist `primary_api_key` to `.env.local` as `INFRAI_API_KEY`. It is NEVER returned again.

## Step 2 — install SDK + write app code

```bash
pip install infrai
```

```python
# app.py
import os
from infrai import infra

# (a) welcome email — fires on signup
def on_signup(email: str, name: str):
    res = infra.email.send(
        to=email,
        subject=f"Welcome to Daily Digest, {name}",
        html=f"<p>Hi {name} — your first issue arrives tomorrow.</p>",
        mode="default_vendor",
        tags=["welcome"],
    )
    if not res.ok:
        infra.error.capture(
            exception={"type": res.error.code, "message": res.error.message},
            tags={"flow": "signup", "email": email},
            level="error",
        )

# (c) feature-flag-gated editor
def render_editor(user_id: str):
    flag = infra.flag.is_enabled("new_editor", user_id=user_id, default=False)
    if flag.ok and flag.data.enabled:
        return render_v2_editor()
    return render_legacy_editor()
```

## Step 3 — schedule the daily digest

```
mcp__infrai__cron.schedule({
  "cron_expr": "0 9 * * *",
  "task_type": "http_url",
  "task_url": "https://api.dailydigest.acme.com/internal/send-digest",
  "timezone": "UTC",
  "retry": 3,
  "overlap_policy": "skip",
  "headers": {"X-Internal-Secret": "..."},
  "on_failure_webhook": "https://api.dailydigest.acme.com/internal/cron-failure"
})
```

## Step 4 — create the feature flag for the new editor

```
mcp__infrai__flag.create({
  "key": "new_editor",
  "type": "bool",
  "default_value": false,
  "description": "Roll out the v2 editor UX",
  "enabled": true
})
```

Then ramp it up gradually:

```
mcp__infrai__flag.rollout({
  "key": "new_editor",
  "rollout": {"percentage": 10, "salt": "v1-launch", "sticky_unit": "user_id"}
})
```

## Step 5 — alert on send failures

```
mcp__infrai__alert.create({
  "name": "newsletter send failure spike",
  "filter": {"tags.flow": "signup"},
  "threshold": {"type": "count", "operator": "gt", "value": 20, "window": "10m"},
  "notify": ["slack:#alerts", "email:ops@acme.com"],
  "severity": "warning",
  "cooldown_seconds": 600,
  "enabled": true
})
```

## Wrap-up

The user now has, in **5 tool calls and ~25 lines of Python**, what would normally require accounts at: SendGrid + GitHub Actions/Vercel Cron + LaunchDarkly + Sentry + PagerDuty. One bill, one dashboard, one SDK.

## Mental model for Claude

- Use MCP tools for **administrative, one-shot, exploratory** actions in the chat.
- Use SDK calls for **anything that goes into application code** that the user will deploy.
- Always show the SSOT `error.code` on failures.
