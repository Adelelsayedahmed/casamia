// The payment_request module (feature 004, data-model.md D31): payments the team asks for on a
// cash-on-delivery order, each paid through its own link or at the showroom.
import { Module } from "@medusajs/framework/utils";
import PaymentRequestModuleService from "./service";

export const PAYMENT_REQUEST_MODULE = "payment_request";

export default Module(PAYMENT_REQUEST_MODULE, { service: PaymentRequestModuleService });
