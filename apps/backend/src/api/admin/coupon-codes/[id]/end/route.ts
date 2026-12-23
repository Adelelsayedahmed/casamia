import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateCampaignsWorkflow } from "@medusajs/medusa/core-flows";
import { findCoupon, readCodeRow } from "../../coupon-codes";

/** Ends a code now: it is refused from this moment, and today is its last day. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const id = req.params.id as string;
  const { campaignId } = await findCoupon(req.scope, id);
  await updateCampaignsWorkflow(req.scope).run({
    input: { campaignsData: [{ id: campaignId, ends_at: new Date() }] },
  });
  res.json({ code: await readCodeRow(req.scope, id) });
}
