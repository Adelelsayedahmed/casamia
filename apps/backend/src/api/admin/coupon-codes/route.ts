import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows";
import { codeRow, readCodesAndOffers, refuseTakenCode } from "../../../lib/codes-and-offers";
import { couponPromotion, readCodeRow } from "./coupon-codes";
import type { NewCouponCodeBody } from "./validators";

/** The coupon codes, newest first, with their uses and status (contracts/admin-api.md). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const now = new Date();
  const { coupons } = await readCodesAndOffers(req.scope);
  res.json({ codes: coupons.map((coupon) => codeRow(coupon, now)) });
}

/** A new coupon code (data-model.md D19). */
export async function POST(
  req: AuthenticatedMedusaRequest<NewCouponCodeBody>,
  res: MedusaResponse,
): Promise<void> {
  await refuseTakenCode(req.scope, req.validatedBody.code);
  const { result } = await createPromotionsWorkflow(req.scope).run({
    input: { promotionsData: [couponPromotion(req.validatedBody)] },
  });
  res.json({ code: await readCodeRow(req.scope, (result[0] as { id: string }).id) });
}
