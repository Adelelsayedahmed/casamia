import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerReturn } from "../../../../../lib/returns";
import { answerReturnChange } from "../../answer";

/** The team accepts a return; the customer is told what happens next (FR-037). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const by = req.auth_context.actor_id;
  await answerReturnChange(
    req,
    res,
    await answerReturn(req.scope, req.params.id as string, null, by),
  );
}
