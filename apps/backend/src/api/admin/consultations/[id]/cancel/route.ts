import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerEnd } from "../../answer";

/** Cancels one that is waiting or confirmed. */
export const POST = (req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> =>
  answerEnd(req, res, "cancelled");
