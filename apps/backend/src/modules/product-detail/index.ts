// The product_detail module (data-model.md D7): one row of Casamia details per product, linked
// one to one (src/links/product-detail.ts).
import { Module } from "@medusajs/framework/utils";
import ProductDetailModuleService from "./service";

export const PRODUCT_DETAIL_MODULE = "product_detail";

export default Module(PRODUCT_DETAIL_MODULE, { service: ProductDetailModuleService });
