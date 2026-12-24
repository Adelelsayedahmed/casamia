import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { keyMatches } from "../../../../../../lib/order-key";
import { writeReview } from "../../../../../../lib/order-reviews";
import { WriteReview } from "./validators";

/**
 * "Write a review" on the order's private page (contracts/store-api.md "Orders", FR-041). The key
 * is checked first, outside the order's lock. Answers the order's page (201).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = WriteReview.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["metadata"],
    filters: { id: orderId },
  });
  const [keyed] = data as { metadata: { page_key_hash?: unknown } | null }[];
  if (keyed === undefined || !keyMatches(req.params.key as string, keyed.metadata?.page_key_hash)) {
    refuse(res, "no_order");
    return;
  }
  await writeReview(req, res, orderId, body.data);
}
