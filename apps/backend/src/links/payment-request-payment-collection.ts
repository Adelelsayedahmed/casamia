// A payment request's own payment collection (feature 004, data-model.md D31): one each, for its
// amount. What the customer pays through the link is paid on it.
import { defineLink } from "@medusajs/framework/utils";
import PaymentModule from "@medusajs/medusa/payment";
import PaymentRequestModule from "../modules/payment-request";

// Medusa 2.23.2 declares the payment module's linkables as `any`, as the order module's.
const collection = PaymentModule.linkable.paymentCollection as Parameters<typeof defineLink>[0];

export default defineLink(PaymentRequestModule.linkable.paymentRequest, collection);
