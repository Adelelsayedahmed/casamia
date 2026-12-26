// The order a return is asked for on (feature 005, data-model.md D42): an order may have several, and
// they are removed with it.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import ReturnRequestModule from "../modules/return-request";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, {
  linkable: ReturnRequestModule.linkable.returnRequest,
  isList: true,
  deleteCascade: true,
});
