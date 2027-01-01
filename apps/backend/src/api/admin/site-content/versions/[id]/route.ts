import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { keptWording } from "../../../../../lib/order-terms";

/**
 * The words of one page as they were when an order was placed under them (feature 006, FR-012,
 * contracts/pages.md "Back office"), for the Owner and Sales: `{ title, parts, day }`.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const wording = await keptWording(req.scope, req.params.id as string);
  if (wording === null) {
    refuse(res, "no_wording");
    return;
  }
  res.json(wording);
}
