import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { keepOrMove, nextInternalCode, refuseTakenCode } from "../../../../lib/codes-and-offers";
import { egyptDay, endOfEgyptDay, lastEgyptDay, startOfEgyptDay } from "../../../../lib/egypt-days";
import {
  changeCodeOrOfferWorkflow,
  deleteCodeOrOfferWorkflow,
} from "../../../../workflows/codes-and-offers";
import { findOffer, offerMetadata, readOfferRow, refuseUnknownGroups } from "../delivery-offers";
import { type ChangeDeliveryOfferBody, DATES_IN_ORDER } from "../validators";

/**
 * Changes an offer: what is left out stays as it is. Taking the owner's code away gives it an
 * internal code again; a date sent again unchanged keeps its moment, so an ended offer stays ended.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<ChangeDeliveryOfferBody>,
  res: MedusaResponse,
): Promise<void> {
  const id = req.params.id as string;
  const current = await findOffer(req.scope, id);
  const asked = req.validatedBody;
  const startsOn = current.startsAt === null ? null : egyptDay(current.startsAt);
  const endsOn = current.endsAt === null ? null : lastEgyptDay(current.endsAt);
  const nextStartsOn = asked.startsOn === undefined ? startsOn : asked.startsOn;
  const nextEndsOn = asked.endsOn === undefined ? endsOn : asked.endsOn;
  if (nextStartsOn !== null && nextEndsOn !== null && nextStartsOn > nextEndsOn) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, DATES_IN_ORDER);
  }
  const next = {
    name: asked.name ?? current.name,
    minOrder: asked.minOrder === undefined ? current.minOrder : asked.minOrder,
    governorates: asked.governorates ?? current.governorates,
    categoryIds: asked.categoryIds ?? current.categoryIds,
    collectionIds: asked.collectionIds ?? current.collectionIds,
  };
  if (asked.categoryIds !== undefined || asked.collectionIds !== undefined) {
    await refuseUnknownGroups(req.scope, asked.categoryIds ?? [], asked.collectionIds ?? []);
  }
  let code = current.promotionCode;
  if (asked.code === null && current.code !== null) code = await nextInternalCode(req.scope);
  if (typeof asked.code === "string" && asked.code !== current.code) {
    await refuseTakenCode(req.scope, asked.code, id);
    code = asked.code;
  }
  await changeCodeOrOfferWorkflow(req.scope).run({
    input: {
      promotion: { id, code, metadata: offerMetadata(next) },
      campaign: {
        id: current.campaignId,
        name: next.name,
        campaign_identifier: code,
        starts_at: keepOrMove(asked.startsOn, current.startsAt, startsOn, startOfEgyptDay),
        ends_at: keepOrMove(asked.endsOn, current.endsAt, endsOn, endOfEgyptDay),
      },
    },
  });
  res.json({ offer: await readOfferRow(req.scope, id) });
}

/** Deletes an offer and its campaign; orders keep the fee it waived. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const id = req.params.id as string;
  const { campaignId } = await findOffer(req.scope, id);
  await deleteCodeOrOfferWorkflow(req.scope).run({ input: { promotionId: id, campaignId } });
  res.json({ id, deleted: true });
}
