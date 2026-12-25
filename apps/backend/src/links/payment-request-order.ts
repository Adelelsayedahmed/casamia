// The order a payment is asked for on (feature 004, data-model.md D31): an order may have several
// requests over time, and they are removed with it.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import PaymentRequestModule from "../modules/payment-request";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, {
  linkable: PaymentRequestModule.linkable.paymentRequest,
  isList: true,
  deleteCascade: true,
});
