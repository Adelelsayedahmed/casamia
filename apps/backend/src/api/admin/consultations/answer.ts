import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { type Answer, changeConsultation, endConsultation } from "../../../lib/consultations";
import { ChangeConsultation, EndConsultation } from "./validators";

/**
 * The booking as it is now, or why not; for a full time, with those that have a place that day, and
 * for one changed meanwhile, with it as it is now.
 */
export function answerConsultation(res: MedusaResponse, answer: Answer, status = 200): void {
  if ("refused" in answer) {
    const { refused, ...why } = answer;
    refuse(res, refused, why);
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
  const { version, teamNote, ...given } = body.data;
  const fields = teamNote === undefined ? given : { ...given, team_note: teamNote };
  const doing = { id: req.params.id as string, version, by: req.auth_context.actor_id };
  answerConsultation(res, await changeConsultation(req.scope, { ...doing, fields, confirm }));
}

/** Cancels a booking, or marks it as done. */
export async function answerEnd(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
  as: "cancelled" | "done",
): Promise<void> {
  const body = EndConsultation.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { version } = body.data;
  const doing = { id: req.params.id as string, version, by: req.auth_context.actor_id };
  answerConsultation(res, await endConsultation(req.scope, { ...doing, as }));
}
