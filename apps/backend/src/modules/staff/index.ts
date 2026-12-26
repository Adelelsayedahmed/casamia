// The staff module (feature 005, data-model.md D36): the people of the back office, each with one
// role. Only the Team page writes it (src/workflows/staff).
import { Module } from "@medusajs/framework/utils";
import StaffModuleService from "./service";

export const STAFF_MODULE = "staff";

export default Module(STAFF_MODULE, { service: StaffModuleService });
