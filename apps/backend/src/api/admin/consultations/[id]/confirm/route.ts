import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerChange } from "../../answer";

/** Confirms one that is waiting, changed first with what is given. */
export const POST = (req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> =>
  answerChange(req, res, true);
