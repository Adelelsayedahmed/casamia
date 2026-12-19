// The product a review is about (data-model.md D15): one product, many reviews. `deleteCascade`
// sits on the reviews: a deleted product's reviews go with it, as a look's pins do.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import ReviewModule from "../modules/review";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the product the
// type defineLink expects.
const product = ProductModule.linkable.product as Parameters<typeof defineLink>[0];

export default defineLink(product, {
  linkable: ReviewModule.linkable.review,
  isList: true,
  deleteCascade: true,
});
