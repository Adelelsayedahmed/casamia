import { model } from "@medusajs/framework/utils";

/**
 * A piece a customer saved to their wishlist (data-model.md D22, option A), linked to the customer
 * (src/links/wishlist-customer.ts) and to the product (src/links/wishlist-product.ts); deleting
 * either deletes it. One per customer and product: the routes check it under the customer's lock.
 * `created_at` is when it was saved; the wishlist lists the newest first.
 */
export const WishlistItem = model.define("wishlist_item", {
  id: model.id({ prefix: "wish" }).primaryKey(),
});
