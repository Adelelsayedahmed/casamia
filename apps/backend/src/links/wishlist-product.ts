// The product a saved piece is (data-model.md D22): one product, saved by many customers; a
// deleted product leaves every wishlist.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import WishlistModule from "../modules/wishlist";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the product the
// type defineLink expects.
const product = ProductModule.linkable.product as Parameters<typeof defineLink>[0];

export default defineLink(product, {
  linkable: WishlistModule.linkable.wishlistItem,
  isList: true,
  deleteCascade: true,
});
