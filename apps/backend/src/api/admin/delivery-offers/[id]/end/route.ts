import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateCampaignsWorkflow } from "@medusajs/medusa/core-flows";
import { findOffer, readOfferRow } from "../../delivery-offers";

/**
 * Ends an offer now: the bag check stops applying it from this moment. One that had not started
 * starts now too, so its start is never after its end and it can still be changed.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const id = req.params.id as string;
  const { campaignId, startsAt } = await findOffer(req.scope, id);
  const now = new Date();
  await updateCampaignsWorkflow(req.scope).run({
    input: {
      campaignsData: [
        {
          id: campaignId,
          ends_at: now,
          ...(startsAt !== null && startsAt > now ? { starts_at: now } : {}),
        },
      ],
    },
  });
  res.json({ offer: await readOfferRow(req.scope, id) });
}
