import { model } from "@medusajs/framework/utils";

/**
 * A person of the back office (feature 005, data-model.md D36, option A). Invited by the Owner with
 * an email and a role; active, with Medusa's user, once they accepted; off when the Owner switches
 * them off. Nobody is deleted, so the history still names them. The database itself keeps the email
 * in lower case and never an active person without an account.
 */
export const StaffMember = model
  .define("staff_member", {
    id: model.id({ prefix: "staff" }).primaryKey(),
    /** The address they were invited with and sign in with, in lower case. */
    email: model.text().unique(),
    role: model.enum(["owner", "sales", "workshop"]),
    status: model.enum(["invited", "active", "off"]).default("invited"),
    /** Medusa's user; empty until the invitation is accepted. */
    user_id: model.text().unique().nullable(),
  })
  .checks([
    { name: "staff_member_email_lower", expression: (c) => `${c.email} = lower(${c.email})` },
    {
      name: "staff_member_active_has_user",
      expression: (c) => `${c.status} <> 'active' OR ${c.user_id} IS NOT NULL`,
    },
  ]);
