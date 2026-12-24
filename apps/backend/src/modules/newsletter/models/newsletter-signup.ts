import { model } from "@medusajs/framework/utils";

/**
 * An address signed up for the newsletter from the footer (data-model.md D23, option A, FR-038):
 * one row per address, its email in lower case. `locale` is the language of the page it signed up
 * on, for the welcome email; `unsubscribe_key_hash` is the SHA-256 of the key in that email's
 * unsubscribe link (FR-039); `unsubscribed_at` is empty while subscribed. Signing up again after
 * unsubscribing clears it, with a new key. `created_at` is the date the owner's list shows (FR-040).
 */
export const NewsletterSignup = model
  .define("newsletter_signup", {
    id: model.id({ prefix: "nl" }).primaryKey(),
    email: model.text().unique(),
    locale: model.enum(["en", "ar"]),
    unsubscribe_key_hash: model.text(),
    unsubscribed_at: model.dateTime().nullable(),
  })
  .checks([
    {
      name: "newsletter_signup_email_lower_case",
      expression: (c) => `${c.email} = lower(${c.email})`,
    },
  ]);
