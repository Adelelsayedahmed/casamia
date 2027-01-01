import { model } from "@medusajs/framework/utils";

/**
 * One wording of one of the shop's pages, kept for good once an order was placed under it (feature
 * 006, data-model.md D45), so the back office can show what its customer agreed to after the page
 * has changed. Never changed and never deleted.
 */
export const SiteContentVersion = model
  .define("site_content_version", {
    id: model.id({ prefix: "contv" }).primaryKey(),
    /** The page's part of packages/site-content: `page_terms` or `page_returns`. */
    part: model.text(),
    /** The page's version then (D41); 0 for the words the site started with, whatever they were. */
    version: model.number(),
    /** The day those words are from, in Egypt: "2027-01-03". */
    day: model.text(),
    /** The page's title and parts, in both languages. */
    value: model.json(),
  })
  .indexes([{ on: ["part", "version"] }]);
