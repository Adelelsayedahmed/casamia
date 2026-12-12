import { model } from "@medusajs/framework/utils";

/**
 * A category's photo (data-model.md D2): the file in storage, its public address and its alt
 * text in both languages (FR-037). Empty alt text falls back to the category name on the site.
 */
export const CategoryImage = model.define("category_image", {
  id: model.id({ prefix: "catimg" }).primaryKey(),
  url: model.text(),
  file_id: model.text(),
  alt_en: model.text().default(""),
  alt_ar: model.text().default(""),
});
