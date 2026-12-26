import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { siteContent } from "../../../lib/site-content";

/**
 * The homepage's content for the storefront (feature 005, contracts/store-api.md "Homepage
 * content"): each part as saved, or as the site started. No versions and nobody's name.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
  res.json(await siteContent(req.scope));
}
