// The customer a saved piece belongs to (data-model.md D22): one customer, many saved pieces,
// deleted with the customer.
import { defineLink } from "@medusajs/framework/utils";
import CustomerModule from "@medusajs/medusa/customer";
import WishlistModule from "../modules/wishlist";

// Medusa 2.23.2 declares the customer module's linkables as `any`; this gives the customer the
// type defineLink expects.
const customer = CustomerModule.linkable.customer as Parameters<typeof defineLink>[0];

export default defineLink(customer, {
  linkable: WishlistModule.linkable.wishlistItem,
  isList: true,
  deleteCascade: true,
});
