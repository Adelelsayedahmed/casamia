// The consultation module (feature 005, data-model.md D40): the free consultations booked on the
// site or added by the team. Changed only by the workflows in src/workflows/consultation.
import { Module } from "@medusajs/framework/utils";
import ConsultationModuleService from "./service";

export const CONSULTATION_MODULE = "consultation";

export default Module(CONSULTATION_MODULE, { service: ConsultationModuleService });
