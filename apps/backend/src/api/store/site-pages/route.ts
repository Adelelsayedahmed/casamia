import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { sitePages } from "../../../lib/site-content";

/**
 * The shop's policy and help pages and the seller's details (feature 006, contracts/pages.md "Store
 * API"): each page as saved, or as the site started, with its version and its day. Nobody's name.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await sitePages(req.scope));
}
