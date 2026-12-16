// A product has at most one row of Casamia details (data-model.md D7). `deleteCascade` sits on
// the details: when the product is deleted, its link goes and the details go with it.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import ProductDetailModule from "../modules/product-detail";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the product the
// type defineLink expects.
const product = ProductModule.linkable.product as Parameters<typeof defineLink>[0];

export default defineLink(product, {
  linkable: ProductDetailModule.linkable.productDetail,
  deleteCascade: true,
});
