// A collection's photo (001 data-model.md D2, feature 002 D12): a record of the category photo
// module, as category and fabric photos are. A collection has at most one photo; `deleteCascade`
// sits on the photo, so deleting the collection removes the link and the photo record with it.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CategoryMediaModule from "../modules/category-media";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the collection the
// type defineLink expects.
const productCollection = ProductModule.linkable.productCollection as Parameters<
  typeof defineLink
>[0];

export default defineLink(productCollection, {
  linkable: CategoryMediaModule.linkable.categoryImage,
  deleteCascade: true,
});
