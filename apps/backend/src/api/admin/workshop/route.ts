import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { workshopList } from "../../../lib/workshop";

/** The orders to make, earliest due day first (contracts/admin-api.md "Stages", FR-005). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ orders: await workshopList(req.scope) });
}
