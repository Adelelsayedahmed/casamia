// The consultations (feature 005, data-model.md D40, FR-022, FR-025): booked on the site, added by
// the team, then changed, confirmed, moved, cancelled or done. src/lib/consultations.ts decides what
// may be done, under the consultations' lock. Each change of the team's keeps who made it, without
// any detail of the visitor. The events go out once the workflow has finished; the worker sends the
// emails (src/subscribers/consultation.ts).
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { emitEventStep } from "@medusajs/medusa/core-flows";
import type { MedusaContainer } from "@medusajs/framework/types";
import { CONSULTATION_MODULE } from "../../modules/consultation";
import type ConsultationModuleService from "../../modules/consultation/service";
import type { Place, Plan, Status, Time } from "../../modules/consultation/values";
import { type Change, recordChangesStep } from "../team-change";

/** A booking came from the site: the team is told, and the visitor who left an email. */
export const CONSULTATION_BOOKED = "casamia.consultation.booked";
/** The team confirmed, moved or cancelled one: its visitor is told. */
export const CONSULTATION_CHANGED = "casamia.consultation.changed";

/**
 * An event whose emails could not be made, as when the database is away for a moment, comes again:
 * 5 times in about 15 seconds. Medusa's event bus gives an event once unless it is asked for more. An
 * email that was made but not taken by the mail server is sent again later by jobs/resend-failed-emails.ts.
 */
const TRIES = { attempts: 5, backoff: { type: "exponential", delay: 1_000 } };

/** What a visitor is told of the team's changes. */
export type Told = "confirmed" | "moved" | "cancelled";
export interface ConsultationChanged {
  id: string;
  what: Told;
  /** The history's line for it: one email for each change. */
  change_id: string;
}

export const consultationService = (container: MedusaContainer) =>
  container.resolve<ConsultationModuleService>(CONSULTATION_MODULE);

/** A booking as it is kept, but for what the database gives it. */
export interface NewConsultation {
  place: Place;
  plan: Plan;
  day: string;
  time: Time;
  name: string;
  mobile: string;
  email: string | null;
  note: string | null;
  locale: "en" | "ar";
  source: "site" | "team";
  status: Status;
  where: string | null;
  team_note: string | null;
}

/** What the team can change on one. */
export type ConsultationChange = Pick<
  NewConsultation,
  "place" | "plan" | "day" | "time" | "status" | "where" | "team_note"
>;

const createConsultationStep = createStep(
  "create-consultation",
  async (consultation: NewConsultation, { container }) => {
    const { id } = await consultationService(container).createConsultations(consultation);
    return new StepResponse(id, id);
  },
  // Undone when a later step fails. Medusa undoes a step that failed itself too, with no id: there is
  // nothing to undo, and deleting by no id empties the table.
  async (id, { container }) => {
    if (id === undefined) return;
    await consultationService(container).deleteConsultations(id);
  },
);

const updateConsultationStep = createStep(
  "update-consultation",
  async (
    { id, before, after }: { id: string; before: ConsultationChange; after: ConsultationChange },
    { container },
  ) => {
    await consultationService(container).updateConsultations({ id, ...after });
    return new StepResponse(null, { id, ...before });
  },
  // Put back as it was; with nothing to put back when this step itself failed.
  async (before, { container }) => {
    if (before === undefined) return;
    await consultationService(container).updateConsultations(before);
  },
);

/** A booking from the site: waiting, and nobody of the team's doing. */
export const bookConsultationWorkflow = createWorkflow(
  "book-consultation",
  (input: NewConsultation) => {
    const id = createConsultationStep(input);
    emitEventStep({
      eventName: CONSULTATION_BOOKED,
      options: TRIES,
      data: transform({ id }, ({ id }) => ({ id })),
    });
    return new WorkflowResponse(id);
  },
);

/** One the team adds by hand; confirmed at once, its visitor is told. */
export const addConsultationWorkflow = createWorkflow(
  "add-consultation",
  (input: { consultation: NewConsultation; by: string }) => {
    const id = createConsultationStep(input.consultation);
    const lines = recordChangesStep(
      transform({ input, id }, ({ input, id }): Change[] => [
        {
          what: "consultation",
          about: id,
          action: "added",
          to: input.consultation.status,
          by: input.by,
        },
      ]),
    );
    when(input, ({ consultation }) => consultation.status === "confirmed").then(() => {
      emitEventStep({
        eventName: CONSULTATION_CHANGED,
        options: TRIES,
        data: transform({ id, lines }, ({ id, lines }) => ({
          id,
          what: "confirmed",
          change_id: lines[0]?.id,
        })),
      });
    });
    return new WorkflowResponse(id);
  },
);

export interface ChangeConsultationInput {
  id: string;
  before: ConsultationChange;
  after: ConsultationChange;
  /** The history's line for it. */
  change: Omit<Change, "what" | "about">;
  /** What its visitor is told; null for nothing. */
  tell: Told | null;
}

/** The team changes, confirms, moves, cancels or finishes one. */
export const changeConsultationWorkflow = createWorkflow(
  "change-consultation",
  (input: ChangeConsultationInput) => {
    updateConsultationStep(input);
    const lines = recordChangesStep(
      transform({ input }, ({ input }): Change[] => [
        { what: "consultation", about: input.id, ...input.change },
      ]),
    );
    when(input, ({ tell }) => tell !== null).then(() => {
      emitEventStep({
        eventName: CONSULTATION_CHANGED,
        options: TRIES,
        data: transform({ input, lines }, ({ input, lines }) => ({
          id: input.id,
          what: input.tell,
          change_id: lines[0]?.id,
        })),
      });
    });
  },
);
