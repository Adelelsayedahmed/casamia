// The look module (data-model.md D14): room photos with a pin on each piece, "Shop the look".
import { Module } from "@medusajs/framework/utils";
import LookModuleService from "./service";

export const LOOK_MODULE = "look";

export default Module(LOOK_MODULE, { service: LookModuleService });
