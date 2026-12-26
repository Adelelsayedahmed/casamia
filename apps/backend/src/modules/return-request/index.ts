// The return_request module (feature 005, data-model.md D42): what customers ask to return.
import { Module } from "@medusajs/framework/utils";
import ReturnRequestModuleService from "./service";

export const RETURN_REQUEST_MODULE = "return_request";

export default Module(RETURN_REQUEST_MODULE, { service: ReturnRequestModuleService });
