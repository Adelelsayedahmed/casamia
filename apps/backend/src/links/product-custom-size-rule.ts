// The custom size rule a product uses (data-model.md "Custom size rules"): many products to one
// rule, at most one rule per product. Deleting a product removes its link and leaves the rule; a
// rule in use cannot be deleted (src/api/admin/custom-size-rules).
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import CustomSizeModule from "../modules/custom-size";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the product the
// type defineLink expects.
const products = { linkable: ProductModule.linkable.product, isList: true } as Parameters<
  typeof defineLink
>[0];

export default defineLink(products, CustomSizeModule.linkable.customSizeRule);
