// The review module (data-model.md D15): customers' reviews of the pieces they received, approved
// in the back office before the shop shows them.
import { Module } from "@medusajs/framework/utils";
import ReviewModuleService from "./service";

export const REVIEW_MODULE = "review";

export default Module(REVIEW_MODULE, { service: ReviewModuleService });
