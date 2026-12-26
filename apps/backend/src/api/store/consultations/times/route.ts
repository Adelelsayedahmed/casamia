import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { siteTimes } from "../../../../lib/consultations";

/**
 * The days and times a consultation can be booked on (contracts/store-api.md "Consultations"): only
 * whether a time is full, never how many are booked. Never cached: one fills as the team confirms.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  res.json({ days: await siteTimes(req.scope) });
}
