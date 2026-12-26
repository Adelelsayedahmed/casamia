import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { askedBy } from "../../../../lib/staff";
import { workshopOrder } from "../../../../lib/workshop";

/** One order to make, with the stages it can go to (contracts/admin-api.md "Stages"). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const order = await workshopOrder(req.scope, req.params.orderId as string, askedBy(req).role);
  if (order === null) {
    refuse(res, "no_order");
    return;
  }
  res.json(order);
}
