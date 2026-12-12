// A category has at most one photo (data-model.md D2). `deleteCascade` sits on the photo: when
// the category is deleted, its link goes and the photo record goes with it (a deleted photo
// never takes its category along). The collection link comes with collections in feature 002.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CategoryMediaModule from "../modules/category-media";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the category the
// type defineLink expects.
const productCategory = ProductModule.linkable.productCategory as Parameters<typeof defineLink>[0];

export default defineLink(productCategory, {
  linkable: CategoryMediaModule.linkable.categoryImage,
  deleteCascade: true,
});
