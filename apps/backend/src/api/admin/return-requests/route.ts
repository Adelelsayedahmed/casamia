import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { returnsList } from "../../../lib/returns-list";
import { ListReturns } from "./validators";

/**
 * The Returns page (feature 005, contracts/admin-api.md "Returns", FR-037): the requests waiting for an
 * answer first, then those whose refund is due. Not Medusa's own `/admin/returns`, which its order page
 * reads.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const query = ListReturns.safeParse(req.query);
  if (!query.success) {
    refuse(res, "invalid");
    return;
  }
  res.json(await returnsList(req.scope, query.data));
}
