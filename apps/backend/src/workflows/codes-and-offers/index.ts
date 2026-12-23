// The "Codes and offers" page's changes (feature 003, data-model.md D19, D26): a code or offer is a
// Medusa promotion with its own campaign (its dates), so a change or a delete touches both, all or
// nothing. Creating one is Medusa's `createPromotionsWorkflow`, which makes the campaign with it.
import type { UpdateCampaignDTO, UpdatePromotionDTO } from "@medusajs/framework/types";
import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import {
  deleteCampaignsWorkflow,
  deletePromotionsWorkflow,
  updateCampaignsWorkflow,
  updatePromotionsWorkflow,
} from "@medusajs/medusa/core-flows";

export interface CodeOrOfferChange {
  promotion: UpdatePromotionDTO;
  campaign: UpdateCampaignDTO;
}

/** Changes a code's or offer's promotion and its campaign together. */
export const changeCodeOrOfferWorkflow = createWorkflow(
  "change-code-or-offer",
  (input: CodeOrOfferChange) => {
    updatePromotionsWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ promotionsData: [input.promotion] })),
    });
    updateCampaignsWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ campaignsData: [input.campaign] })),
    });
    return new WorkflowResponse(input.promotion.id);
  },
);

/** Deletes a code's or offer's promotion, then its campaign. Orders keep what they used. */
export const deleteCodeOrOfferWorkflow = createWorkflow(
  "delete-code-or-offer",
  (input: { promotionId: string; campaignId: string }) => {
    deletePromotionsWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ ids: [input.promotionId] })),
    });
    deleteCampaignsWorkflow.runAsStep({
      input: transform({ input }, ({ input }) => ({ ids: [input.campaignId] })),
    });
    return new WorkflowResponse(input.promotionId);
  },
);
