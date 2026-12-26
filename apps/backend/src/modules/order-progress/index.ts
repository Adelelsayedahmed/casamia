// The order_progress module (feature 005, data-model.md D37): each order's stage and due day.
import { Module } from "@medusajs/framework/utils";
import OrderProgressModuleService from "./service";

export const ORDER_PROGRESS_MODULE = "order_progress";

export default Module(ORDER_PROGRESS_MODULE, { service: OrderProgressModuleService });
