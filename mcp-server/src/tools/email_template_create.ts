import { inputSchemaFrom } from "../_spec.js";
import { callInfrai } from "./_proxy.js";
import type { InfraiTool } from "./_types.js";

/**
 * email.template.create — store a Mustache-flavored template you can later
 * reference by `template_id` in email.send.
 *
 * Few-shot:
 *   { "name":"welcome", "subject":"Welcome {{name}}!", "html":"<p>Hi {{name}}!</p>" }
 *   → ok:true, data:{ template_id:"tmpl_..." }
 */
export const email_template_create: InfraiTool = {
  name: "email.template.create",
  module: "comm-email",
  description:
    "Create a stored email template (Mustache placeholders supported). " +
    "Reference its template_id in email.send for repeatable transactional flows. Example: " +
    '{"name":"welcome","subject":"Welcome {{name}}!","html":"<p>Hi {{name}}!</p>"}.',
  inputSchema: inputSchemaFrom(
    { module: "comm-email", name: "Template" },
    {
      overrides: {
        required: ["name", "subject", "html"],
        description: "Subset of Template fields the client supplies; server fills template_id / timestamps.",
      },
    }
  ),
  handler: (args, ctx) =>
    callInfrai({ module: "comm-email", action: "template/create", payload: args }, ctx),
};
