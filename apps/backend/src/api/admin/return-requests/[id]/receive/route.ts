import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { receiveReturn } from "../../../../../lib/returns";
import { answerReturnChange } from "../../answer";
import { ReceiveReturn } from "../../validators";

/** Its pieces are back: their condition, and which go back into the stock (FR-037, FR-040). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = ReceiveReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const id = req.params.id as string;
  const by = req.auth_context.actor_id;
  await answerReturnChange(req, res, await receiveReturn(req.scope, id, body.data.items, by));
}
