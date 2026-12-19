import { model } from "@medusajs/framework/utils";

/**
 * A customer's review of a product (data-model.md D15), linked to the product and to the order it
 * came from (src/links/review-product.ts, src/links/review-order.ts). The shop shows it once the
 * team approves it; `created_at` is the date shown. No star rating (spec Assumptions). The database
 * itself keeps a review that is not approved off the homepage.
 */
export const Review = model
  .define("review", {
    id: model.id({ prefix: "rev" }).primaryKey(),
    /** As the reviewer chose to be named, e.g. "Mona A.". */
    display_name: model.text(),
    body: model.text(),
    /** The language it was written in; it reads in it on both sites. */
    locale: model.enum(["en", "ar"]),
    status: model.enum(["waiting", "approved", "rejected"]).default("waiting"),
    on_homepage: model.boolean().default(false),
    /** When it was last approved; empty until then. */
    approved_at: model.dateTime().nullable(),
  })
  .checks([
    {
      name: "review_homepage_approved",
      expression: (c) => `NOT ${c.on_homepage} OR ${c.status} = 'approved'`,
    },
  ]);
