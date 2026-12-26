import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../../lib/bag-answers";
import { readOrder } from "../../../../../../lib/order-view";
import { quoteReturn } from "../../../../../../lib/returns";
import { QuoteReturn } from "../../../../../store/order-pages/[id]/[key]/returns/validators";

/** What the customer on the phone would get back, before the team starts the return. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = QuoteReturn.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  if ((await readOrder(req.scope, orderId)) === null) {
    refuse(res, "no_order");
    return;
  }
  await quoteReturn(req, res, orderId, body.data, "team");
}
