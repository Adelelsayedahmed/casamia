// The order_refund module (feature 004, data-model.md D32): money the team sends back on an order,
// through Paymob to the card or wallet it came from, or by bank transfer.
import { Module } from "@medusajs/framework/utils";
import OrderRefundModuleService from "./service";

export const ORDER_REFUND_MODULE = "order_refund";

export default Module(ORDER_REFUND_MODULE, { service: OrderRefundModuleService });
