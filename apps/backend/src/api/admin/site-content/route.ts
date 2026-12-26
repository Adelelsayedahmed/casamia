import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { addressesOf } from "../../../lib/addresses";
import { savedParts } from "../../../lib/site-content";

/**
 * The homepage's twelve parts, and the site they show on (feature 005, contracts/admin-api.md
 * "Homepage content").
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ site: addressesOf(req.scope).shop, parts: await savedParts(req.scope) });
}
