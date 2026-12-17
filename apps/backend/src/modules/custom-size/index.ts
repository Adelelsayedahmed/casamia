// The custom_size module (data-model.md "Custom size rules"): the rules that price a size the
// customer sets, and the one function that works out that price (pricing.ts).
import { Module } from "@medusajs/framework/utils";
import CustomSizeModuleService from "./service";

export const CUSTOM_SIZE_MODULE = "custom_size";

export default Module(CUSTOM_SIZE_MODULE, { service: CustomSizeModuleService });
