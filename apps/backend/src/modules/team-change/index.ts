// The team_change module (feature 005, data-model.md D38): who did what in the back office, and
// when. Written by the step in src/workflows/team-change, in the same workflow as the change.
import { Module } from "@medusajs/framework/utils";
import TeamChangeModuleService from "./service";

export const TEAM_CHANGE_MODULE = "team_change";

export default Module(TEAM_CHANGE_MODULE, { service: TeamChangeModuleService });
