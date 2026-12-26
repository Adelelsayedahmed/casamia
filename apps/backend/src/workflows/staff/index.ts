// The team's accounts (feature 005, FR-019, data-model.md D36): a person added with their
// invitation, invited again, given another role, switched off or on again. Each keeps who did it.
// src/lib/team.ts decides what may be done, under the team's lock.
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import {
  createInvitesWorkflow,
  deleteInvitesWorkflow,
  refreshInviteTokensWorkflow,
} from "@medusajs/medusa/core-flows";
import type { Role } from "../../lib/access";
import { type StaffRecord, staffService } from "../../lib/staff";
import { type Change, recordChangesStep } from "../team-change";

const addStep = createStep(
  "add-staff-member",
  async ({ email, role }: { email: string; role: Role }, { container }) => {
    const { id } = await staffService(container).createStaffMembers({ email, role });
    return new StepResponse(id, id);
  },
  // Undone when the invitation can't be made. Medusa undoes a step that failed itself too, with no
  // id: there is nothing to undo, and deleting by no id empties the table.
  async (id, { container }) => {
    if (id === undefined) return;
    await staffService(container).deleteStaffMembers(id);
  },
);

type Changed = Pick<StaffRecord, "id" | "role" | "status" | "user_id">;

const changeStep = createStep(
  "change-staff-member",
  async ({ before, after }: { before: Changed; after: Changed }, { container }) => {
    await staffService(container).updateStaffMembers(after);
    return new StepResponse(null, before);
  },
  // Put back as it was; with nothing to put back when this step itself failed.
  async (before, { container }) => {
    if (before === undefined) return;
    await staffService(container).updateStaffMembers(before);
  },
);

/** Adds a person and makes their invitation, which emails it (src/subscribers/staff-invited.ts). */
export const addPersonWorkflow = createWorkflow(
  "add-person",
  (input: { email: string; role: Role; by: string }) => {
    const id = addStep(input);
    createInvitesWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ invites: [{ email: input.email }] })),
    });
    recordChangesStep(
      transform({ input, id }, ({ input, id }): Change[] => [
        { what: "staff", about: id, action: "added", to: input.role, by: input.by },
      ]),
    );
    return new WorkflowResponse(id);
  },
);

/** A new link for someone still invited: the one before it stops working. */
export const inviteAgainWorkflow = createWorkflow(
  "invite-again",
  (input: { id: string; invite_id: string; by: string }) => {
    refreshInviteTokensWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ invite_ids: [input.invite_id] })),
    });
    recordChangesStep(
      transform({ input }, ({ input }): Change[] => [
        { what: "staff", about: input.id, action: "invited_again", by: input.by },
      ]),
    );
  },
);

export interface ChangePersonInput {
  before: Changed;
  after: Changed;
  /** Switched off while invited: the invitations that end. */
  endInvites: string[];
  /** Switched on again without ever having accepted: invited anew, at this address. */
  invite: string | null;
  changes: Change[];
}

/** Another role, or switched off or on. */
export const changePersonWorkflow = createWorkflow("change-person", (input: ChangePersonInput) => {
  changeStep(input);
  when(input, ({ endInvites }) => endInvites.length > 0).then(() => {
    deleteInvitesWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ ids: input.endInvites })),
    });
  });
  when(input, ({ invite }) => invite !== null).then(() => {
    createInvitesWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({
        invites: [{ email: input.invite as string }],
      })),
    });
  });
  recordChangesStep(input.changes);
});
