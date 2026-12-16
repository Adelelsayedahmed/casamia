// A fabric's photo (data-model.md D9): a fabric is a value of the shared option "Fabric", and its
// photo and alt texts are a record of the category photo module, as category photos are. A value
// has at most one photo; `deleteCascade` sits on the photo, so deleting the value (or its option)
// removes the link and the photo record with it.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CategoryMediaModule from "../modules/category-media";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the option value
// the type defineLink expects.
const optionValue = ProductModule.linkable.productOptionValue as Parameters<typeof defineLink>[0];

export default defineLink(optionValue, {
  linkable: CategoryMediaModule.linkable.categoryImage,
  deleteCascade: true,
});
