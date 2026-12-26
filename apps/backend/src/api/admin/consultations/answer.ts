import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { type Answer, changeConsultation, endConsultation } from "../../../lib/consultations";
import { ChangeConsultation } from "./validators";

/** The booking as it is now, or why not; for a full time, with those that have a place that day. */
export function answerConsultation(res: MedusaResponse, answer: Answer, status = 200): void {
  if ("refused" in answer) {
    refuse(res, answer.refused, answer.times === undefined ? {} : { times: answer.times });
    return;
  }
  res.status(status).json(answer);
}

/** Changes a booking, and with `confirm` confirms it as changed (FR-025). */
export async function answerChange(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  confirm: boolean,
): Promise<void> {
  const body = ChangeConsultation.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { teamNote, ...given } = body.data;
  const fields = teamNote === undefined ? given : { ...given, team_note: teamNote };
  const id = req.params.id as string;
  const by = req.auth_context.actor_id;
  answerConsultation(res, await changeConsultation(req.scope, { id, by, fields, confirm }));
}

/** Cancels a booking, or marks it as done. */
export async function answerEnd(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  as: "cancelled" | "done",
): Promise<void> {
  const id = req.params.id as string;
  const by = req.auth_context.actor_id;
  answerConsultation(res, await endConsultation(req.scope, { id, by, as }));
}
