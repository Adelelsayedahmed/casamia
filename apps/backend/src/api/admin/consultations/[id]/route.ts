import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { answerChange } from "../answer";

/** Changes one that is waiting or confirmed; a confirmed one's visitor is told of its new time. */
export const POST = (req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> =>
  answerChange(req, res, false);
