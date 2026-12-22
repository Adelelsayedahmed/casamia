// The cancel_request module (data-model.md D20): customers' requests to cancel an order, answered
// by the team on the order's "Casamia order" panel.
import { Module } from "@medusajs/framework/utils";
import CancelRequestModuleService from "./service";

export const CANCEL_REQUEST_MODULE = "cancel_request";

export default Module(CANCEL_REQUEST_MODULE, { service: CancelRequestModuleService });
