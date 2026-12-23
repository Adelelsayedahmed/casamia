import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows";
import {
  nextInternalCode,
  readCodesAndOffers,
  refuseTakenCode,
} from "../../../lib/codes-and-offers";
import { endOfEgyptDay, startOfEgyptDay } from "../../../lib/egypt-days";
import { offerMetadata, offerRows, readOfferRow, refuseUnknownGroups } from "./delivery-offers";
import type { NewDeliveryOfferBody } from "./validators";

/** The free-delivery offers, newest first, with their status (contracts/admin-api.md). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const { offers } = await readCodesAndOffers(req.scope);
  res.json({ offers: await offerRows(req.scope, offers) });
}

/**
 * A new offer (data-model.md D26): a promotion taking 100% off the delivery, VAT included, with
 * the owner's code or an internal one, a campaign for its dates and its conditions beside it.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<NewDeliveryOfferBody>,
  res: MedusaResponse,
): Promise<void> {
  const offer = req.validatedBody;
  if (offer.code !== null) await refuseTakenCode(req.scope, offer.code);
  await refuseUnknownGroups(req.scope, offer.categoryIds, offer.collectionIds);
  const code = offer.code ?? (await nextInternalCode(req.scope));
  const { result } = await createPromotionsWorkflow(req.scope).run({
    input: {
      promotionsData: [
        {
          code,
          type: "standard",
          status: "active",
          is_automatic: false,
          is_tax_inclusive: true,
          limit: null,
          application_method: {
            type: "percentage",
            target_type: "shipping_methods",
            allocation: "across",
            value: 100,
            currency_code: "egp",
          },
          campaign: {
            name: offer.name,
            campaign_identifier: code,
            starts_at: offer.startsOn === null ? null : startOfEgyptDay(offer.startsOn),
            ends_at: offer.endsOn === null ? null : endOfEgyptDay(offer.endsOn),
          },
          metadata: offerMetadata(offer),
        },
      ],
    },
  });
  res.json({ offer: await readOfferRow(req.scope, (result[0] as { id: string }).id) });
}
