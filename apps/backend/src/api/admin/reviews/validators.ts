import { z } from "@medusajs/framework/zod";
import { REVIEW_STATUSES } from "../../../lib/reviews";

/** The tab of the "Reviews" page: one status, or every review without it. */
export const ListReviews = z.object({ status: z.enum(REVIEW_STATUSES).optional() });

/**
 * What the "Reviews" page changes (data-model.md D15): approve or reject, put on or off the
 * homepage, or both. A review never goes back to waiting.
 */
export const ChangeReview = z
  .object({
    status: z.enum(["approved", "rejected"]).optional(),
    on_homepage: z.boolean().optional(),
  })
  .strict()
  .refine((body) => body.status !== undefined || body.on_homepage !== undefined, {
    error: "Nothing to change",
  });

export type ChangeReviewBody = z.infer<typeof ChangeReview>;
