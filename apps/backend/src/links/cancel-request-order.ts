// The order a cancellation request is about (data-model.md D20): an order may have several over
// time, and its requests are removed with it.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import CancelRequestModule from "../modules/cancel-request";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, {
  linkable: CancelRequestModule.linkable.cancelRequest,
  isList: true,
  deleteCascade: true,
});
