// The order a refund is made on (feature 004, data-model.md D32): an order may have several, and
// they are removed with it.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import OrderRefundModule from "../modules/order-refund";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, {
  linkable: OrderRefundModule.linkable.orderRefund,
  isList: true,
  deleteCascade: true,
});
