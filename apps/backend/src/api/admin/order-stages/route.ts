import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { openCounts, ordersByStage } from "../../../lib/orders-by-stage";
import { OrderStagesQuery } from "./validators";

/**
 * The orders at a stage, or the late ones, a page at a time, and how many wait at each stage
 * (contracts/admin-api.md "Lists", FR-006).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const query = OrderStagesQuery.safeParse(req.query);
  if (!query.success) {
    refuse(res, "invalid");
    return;
  }
  const { orders, count } = await ordersByStage(req.scope, query.data);
  res.json({ orders, count, open: await openCounts(req.scope) });
}
