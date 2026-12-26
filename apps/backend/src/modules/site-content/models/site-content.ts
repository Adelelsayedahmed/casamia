import { model } from "@medusajs/framework/utils";

/**
 * One part of the homepage's content, once it was saved (feature 005, data-model.md D41, option A).
 * Who saved it, and when, is its last line in the history (D38).
 */
export const SiteContent = model.define("site_content", {
  id: model.id({ prefix: "cont" }).primaryKey(),
  /** One of the twelve parts of packages/site-content, such as `top_bar` or `hero`. */
  part: model.text().unique(),
  /** The part as the storefront gets it; empty for the sale while there is none. */
  value: model.json().nullable(),
  /** 1 the first time it is saved, one more each time: a page opened before a save can't undo it. */
  version: model.number(),
});
