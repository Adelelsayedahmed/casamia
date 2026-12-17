// The product a look's pin stands on (data-model.md D14): one product may have many pins, in one
// look (a table sold with its chairs) or in several. `deleteCascade` sits on the pins: a deleted
// product's pins go with it, and the look stays.
import { defineLink } from "@medusajs/framework/utils";
import ProductModule from "@medusajs/medusa/product";
import LookModule from "../modules/look";

// Medusa 2.23.2 declares the product module's linkables as `any`; this gives the product the
// type defineLink expects.
const product = ProductModule.linkable.product as Parameters<typeof defineLink>[0];

export default defineLink(product, {
  linkable: LookModule.linkable.lookPin,
  isList: true,
  deleteCascade: true,
});
