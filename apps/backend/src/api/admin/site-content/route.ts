import { homeParts, pagesParts } from "@casamia/site-content";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { addressesOf } from "../../../lib/addresses";
import { savedParts } from "../../../lib/site-content";

/**
 * The homepage's twelve parts, or with `?of=pages` the shop's pages and the seller's details, and the
 * site they show on (feature 005, contracts/admin-api.md "Homepage content"; feature 006,
 * contracts/pages.md).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const parts = req.query.of === "pages" ? pagesParts : homeParts;
  res.json({ site: addressesOf(req.scope).shop, parts: await savedParts(req.scope, parts) });
}
