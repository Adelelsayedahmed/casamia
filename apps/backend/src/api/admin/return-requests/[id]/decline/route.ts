import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { answerReturn } from "../../../../../lib/returns";
import { answerReturnChange } from "../../answer";
import { DeclineReturn } from "../../validators";

/** The team declines a return with a reason, which the customer reads (FR-037). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = DeclineReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const id = req.params.id as string;
  const by = req.auth_context.actor_id;
  await answerReturnChange(req, res, await answerReturn(req.scope, id, body.data.answer, by));
}
