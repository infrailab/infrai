import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * webhook.endpoint.create — provision a public ingress URL Infrai will accept
 * webhooks on, verify signatures for, then forward to your private service.
 *
 * Few-shot:
 *   { "name":"stripe-prod", "source_type":"stripe", "forward_to":"https://internal/stripe" }
 *   → ok:true, data:{ endpoint_id:"ep_...", ingress_url:"https://wh.infrailab.com/ep_..." }
 */
export const webhook_endpoint_create: InfraiTool = {
  name: "webhook.endpoint.create",
  module: "scheduling",
  description:
    "Provision a verifying webhook ingress (Stripe / GitHub / Twilio / Shopify / Slack / WeChat / Alipay / SendGrid signatures supported). " +
    "Infrai validates the signature then forwards to your private URL. Example: " +
    '{"name":"stripe-prod","source_type":"stripe","forward_to":"https://internal/stripe"}.',
  inputSchema: inputSchemaFrom(
    { module: "scheduling", name: "WebhookEndpoint" },
    {
      overrides: {
        required: ["name", "source_type"],
        description: "Subset of WebhookEndpoint the client supplies; server fills endpoint_id / ingress_url / created_at.",
      },
    }
  ),
  handler: (args, ctx) =>
    callInfrai({ module: "scheduling", action: "webhook/endpoint/create", payload: args }, ctx),
};
