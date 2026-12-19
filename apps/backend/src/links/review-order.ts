// The order a review came from (data-model.md D15): one order, a review of each of its products
// at most (src/lib/reviews.ts). Feature 003 lets customers write them from a delivered order.
import { defineLink } from "@medusajs/framework/utils";
import OrderModule from "@medusajs/medusa/order";
import ReviewModule from "../modules/review";

// Medusa 2.23.2 declares the order module's linkables as `any`; this gives the order the type
// defineLink expects.
const order = OrderModule.linkable.order as Parameters<typeof defineLink>[0];

export default defineLink(order, { linkable: ReviewModule.linkable.review, isList: true });
