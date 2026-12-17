import { model } from "@medusajs/framework/utils";
import { Look } from "./look";

/**
 * A place on a look's photo where a product stands (data-model.md D14): whole thousandths from the
 * photo's left and top, as it is shown (16:9, cut from its centre). A product that stands in
 * several places, as a table sold with its chairs, has a pin on each (src/links/look-pin-product.ts).
 * The database itself refuses a place outside the photo.
 */
export const LookPin = model
  .define("look_pin", {
    id: model.id({ prefix: "lpin" }).primaryKey(),
    x: model.number(),
    y: model.number(),
    rank: model.number(),
    look: model.belongsTo(() => Look, { mappedBy: "pins" }),
  })
  .checks([
    {
      name: "look_pin_place",
      expression: (c) => `${c.x} BETWEEN 0 AND 1000 AND ${c.y} BETWEEN 0 AND 1000`,
    },
  ]);
