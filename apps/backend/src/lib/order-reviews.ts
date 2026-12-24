// "Write a review" (contracts/store-api.md "Orders" and "Accounts", FR-041, data-model.md D15), for
// the order's private page and the account's order page alike: one review of each piece of a
// delivered order, waiting until the team approves it (002's "Reviews" page).
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { type Refusal, refuse } from "./bag-answers";
import { underOrderLock } from "./order-lock";
import {
  type OrderRecord,
  orderStatus,
  orderView,
  readOrder,
  reviewedProducts,
} from "./order-view";
import { addReview } from "./reviews";

/** What the customer sent (validated as text already). */
export interface WrittenReview {
  product_id: string;
  display_name: string;
  body: string;
  locale: "en" | "ar";
}

/** A name to show of 1 to 60 characters, a review of 10 to 2,000, once trimmed (FR-041). */
const NAME = { least: 1, most: 60 };
const BODY = { least: 10, most: 2_000 };
const within = (text: string, { least, most }: { least: number; most: number }) =>
  text.length >= least && text.length <= most;

/**
 * Writes the review, the customer's right to the order already checked, and answers the order's
 * page (201). The order is checked under its lock, so the same piece sent twice at once makes one
 * review.
 */
export async function writeReview(
  req: Pick<MedusaRequest, "scope" | "locale">,
  res: MedusaResponse,
  orderId: string,
  written: WrittenReview,
): Promise<void> {
  const display_name = written.display_name.trim();
  const body = written.body.trim();
  if (!within(display_name, NAME)) {
    refuse(res, "display_name");
    return;
  }
  if (!within(body, BODY)) {
    refuse(res, "review_body");
    return;
  }
  const { product_id, locale } = written;
  const outcome = await underOrderLock(req.scope, orderId, async (): Promise<Refusal | null> => {
    // Orders are never deleted, so the order just found is there.
    const order = (await readOrder(req.scope, orderId)) as OrderRecord;
    if (orderStatus(order).status !== "delivered") return "not_delivered";
    const [product] = await req.scope
      .resolve(Modules.PRODUCT)
      .listProducts({ id: product_id }, { select: ["id"] });
    // A piece deleted from the shop since can't be reviewed: its reviews went with it.
    if (product === undefined || !order.items.some((item) => item.product_id === product_id)) {
      return "not_in_order";
    }
    if ((await reviewedProducts(req.scope, order)).has(product_id)) return "already_reviewed";
    await addReview(req.scope, { product_id, order_id: orderId, display_name, body, locale });
    return null;
  });
  if (outcome !== null) {
    refuse(res, outcome);
    return;
  }
  const order = (await readOrder(req.scope, orderId)) as OrderRecord;
  res.status(201).json(await orderView(req.scope, order, req.locale));
}
