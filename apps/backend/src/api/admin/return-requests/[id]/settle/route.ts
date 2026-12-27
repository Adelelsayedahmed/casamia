import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { settleReturn } from "../../../../../lib/returns";
import { answerReturnChange } from "../../answer";
import { SettleReturn } from "../../validators";

/** The Owner settles a return, and the refund goes back the way the money came (FR-038, FR-039). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = SettleReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const id = req.params.id as string;
  const by = req.auth_context.actor_id;
  await answerReturnChange(req, res, await settleReturn(req.scope, id, body.data, by));
}
