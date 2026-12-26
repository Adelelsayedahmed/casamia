import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deliveriesToPlan } from "../../../lib/deliveries";

/**
 * The Deliveries page (contracts/admin-api.md "Deliveries", FR-009, FR-010): the orders ready with no
 * day, those whose day has passed, and the coming days in order, with what the driver needs.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await deliveriesToPlan(req.scope));
}
