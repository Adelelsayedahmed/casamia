// Each order's progress (feature 005, data-model.md D37): one row, removed with the order.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import OrderProgressModule from "../modules/order-progress";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, {
  linkable: OrderProgressModule.linkable.orderProgress,
  deleteCascade: true,
});
