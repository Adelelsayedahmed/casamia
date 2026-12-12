// The category_media module (data-model.md D2): one table of category photos, linked 1-to-1 to
// product categories (src/links/category-image.ts).
import { Module } from "@medusajs/framework/utils";
import CategoryMediaModuleService from "./service";

export const CATEGORY_MEDIA_MODULE = "category_media";

export default Module(CATEGORY_MEDIA_MODULE, { service: CategoryMediaModuleService });
