import type { Context, InferTypeOf } from "@medusajs/framework/types";
import {
  InjectTransactionManager,
  MedusaContext,
  MedusaError,
  MedusaService,
} from "@medusajs/framework/utils";
import { Review } from "./models/review";

type ReviewRecord = InferTypeOf<typeof Review>;

/** What the "Reviews" page changes: its status, whether it is on the homepage, or both. */
export interface ReviewChange {
  status?: ReviewRecord["status"];
  on_homepage?: boolean;
}

class ReviewModuleService extends MedusaService({ Review }) {
  /**
   * Approves or rejects a review, or puts it on or off the homepage (data-model.md "Review"): a
   * waiting review is approved or rejected, and the team may change its mind both ways, but a
   * review never goes back to waiting. Rejecting takes it off the homepage; only an approved
   * review can be on it. Approving notes when.
   */
  @InjectTransactionManager()
  async changeReview(
    id: string,
    { status, on_homepage }: ReviewChange,
    @MedusaContext() context: Context = {},
  ): Promise<ReviewRecord> {
    const current = await this.retrieveReview(id, {}, context);
    const next = status ?? current.status;
    if (next === "waiting" && current.status !== "waiting") {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A review cannot go back to waiting");
    }
    const homepage = on_homepage ?? (next === "approved" && current.on_homepage);
    if (homepage && next !== "approved") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Only an approved review can be on the homepage",
      );
    }
    const approvedNow = next === "approved" && current.status !== "approved";
    return this.updateReviews(
      {
        id,
        status: next,
        on_homepage: homepage,
        ...(approvedNow ? { approved_at: new Date() } : {}),
      },
      context,
    );
  }
}

export default ReviewModuleService;
