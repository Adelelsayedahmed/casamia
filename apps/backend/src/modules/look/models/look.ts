import { model } from "@medusajs/framework/utils";
import { LookPin } from "./look-pin";

/**
 * A look (data-model.md D14): a room photo (src/links/look-image.ts) with pins on the pieces in
 * it. Its Arabic name comes from the Translation Module, like a product's. `rank` is its place on
 * the looks page; the first shown one is also the homepage's banner.
 */
export const Look = model
  .define("look", {
    id: model.id({ prefix: "look" }).primaryKey(),
    name: model.text().translatable(),
    rank: model.number(),
    hidden: model.boolean().default(false),
    pins: model.hasMany(() => LookPin, { mappedBy: "look" }),
  })
  .cascades({ delete: ["pins"] });
