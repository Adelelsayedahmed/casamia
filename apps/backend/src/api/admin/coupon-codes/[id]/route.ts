import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { keepOrMove, refuseTakenCode } from "../../../../lib/codes-and-offers";
import { endOfEgyptDay, lastEgyptDay } from "../../../../lib/egypt-days";
import {
  changeCodeOrOfferWorkflow,
  deleteCodeOrOfferWorkflow,
} from "../../../../workflows/codes-and-offers";
import { codeMethod, findCoupon, readCodeRow, refuseUsedChanges } from "../coupon-codes";
import { type ChangeCouponCodeBody, PERCENT_LIMIT } from "../validators";

/**
 * Changes a code: what is left out stays as it is. A used code changes only its end date, minimum
 * and limit (contracts/admin-api.md "Checks"); an end date sent again unchanged keeps its moment,
 * so a code ended now stays ended.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<ChangeCouponCodeBody>,
  res: MedusaResponse,
): Promise<void> {
  const id = req.params.id as string;
  const current = await findCoupon(req.scope, id);
  const asked = req.validatedBody;
  const endsOn = current.endsAt === null ? null : lastEgyptDay(current.endsAt);
  const next = {
    ...current,
    code: asked.code ?? current.code,
    kind: asked.kind ?? current.kind,
    value: asked.value ?? current.value,
    endsAt: keepOrMove(asked.endsOn, current.endsAt, endsOn, endOfEgyptDay),
    minOrder: asked.minOrder === undefined ? current.minOrder : asked.minOrder,
    limit: asked.limit === undefined ? current.limit : asked.limit,
  };
  refuseUsedChanges(current, next);
  if (next.kind === "percent" && next.value > 100) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, PERCENT_LIMIT);
  }
  if (next.code !== current.code) await refuseTakenCode(req.scope, next.code, id);
  await changeCodeOrOfferWorkflow(req.scope).run({
    input: {
      promotion: {
        id,
        code: next.code,
        limit: next.limit,
        application_method: codeMethod(next.kind, next.value),
        metadata: { min_order: next.minOrder },
      },
      campaign: {
        id: current.campaignId,
        name: next.code,
        campaign_identifier: next.code,
        ends_at: next.endsAt,
      },
    },
  });
  res.json({ code: await readCodeRow(req.scope, id) });
}

/** Deletes a code and its campaign; orders keep the code they used. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const id = req.params.id as string;
  const { campaignId } = await findCoupon(req.scope, id);
  await deleteCodeOrOfferWorkflow(req.scope).run({ input: { promotionId: id, campaignId } });
  res.json({ id, deleted: true });
}
