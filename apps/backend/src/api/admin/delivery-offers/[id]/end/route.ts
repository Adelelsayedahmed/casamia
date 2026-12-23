import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateCampaignsWorkflow } from "@medusajs/medusa/core-flows";
import { findOffer, readOfferRow } from "../../delivery-offers";

/** Ends an offer now: the bag check stops applying it from this moment. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const id = req.params.id as string;
  const { campaignId } = await findOffer(req.scope, id);
  await updateCampaignsWorkflow(req.scope).run({
    input: { campaignsData: [{ id: campaignId, ends_at: new Date() }] },
  });
  res.json({ offer: await readOfferRow(req.scope, id) });
}
