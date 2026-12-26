// The step every change made in the back office ends with (feature 005, research R6, data-model.md
// D38): who did what, written in the same workflow, so there is never one without the other.
import type { MedusaContainer } from "@medusajs/framework/types";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { TEAM_CHANGE_MODULE } from "../../modules/team-change";
import type { CHANGED } from "../../modules/team-change/models/team-change";
import type TeamChangeModuleService from "../../modules/team-change/service";

/** One line of the history. */
export interface Change {
  what: (typeof CHANGED)[number];
  about: string;
  action: string;
  from?: string | null;
  to?: string | null;
  /** The person's user id; null for the shop itself. */
  by: string | null;
}

/** The last line of an order's timeline: delivered or cancelled, and from which stage. */
export const endedLine = ({
  order_id,
  from,
  to,
  by,
}: {
  order_id: string;
  from: string;
  to: "delivered" | "cancelled";
  by: string;
}): Change => ({ what: "order", about: order_id, action: "stage", from, to, by });

export const teamChanges = (container: MedusaContainer) =>
  container.resolve<TeamChangeModuleService>(TEAM_CHANGE_MODULE);

export const recordChangesStep = createStep(
  "record-team-changes",
  async (changes: Change[], { container }) => {
    const lines = await teamChanges(container).createTeamChanges(changes);
    return new StepResponse(
      lines,
      lines.map(({ id }) => id),
    );
  },
  // Taken back when a later step fails. Medusa undoes a step that failed itself too, with no ids:
  // there is nothing to undo, and deleting by no id empties the table.
  async (ids, { container }) => {
    if (ids === undefined) return;
    await teamChanges(container).deleteTeamChanges(ids);
  },
);
