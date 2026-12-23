import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../lib/bag-answers";
import { readBagView } from "../../../../lib/bag-view";
import { type BagCheck, bagCheckWorkflow } from "../../../../workflows/bag-check";

/** How long a request for a bag waits for another on the same bag, in seconds. */
export const BAG_WAIT = 30;

/**
 * Checks the bag and answers it (contracts/store-api.md `BagView`), in the asked language; a bag
 * that does not exist or was ordered answers `not_found`. The check changes the bag (prices, its
 * delivery fee), so it runs under the bag's lock, the key Medusa's own cart changes and placing
 * take: two checks at once would each set the fee. Never cached.
 */
export async function answerBag(
  req: MedusaStoreRequest,
  res: MedusaResponse,
  coupon?: string | null,
): Promise<void> {
  const cartId = req.params.id as string;
  const result = await req.scope
    .resolve(Modules.LOCKING)
    .execute(cartId, async () => (await checkBag(req, cartId, coupon)).result, {
      timeout: BAG_WAIT,
    });
  await answerChecked(req, res, cartId, result);
}

/** Runs the bag check; with `coupon`, the shopper's code is set (null removes it). */
export const checkBag = (req: MedusaStoreRequest, cartId: string, coupon?: string | null) =>
  bagCheckWorkflow(req.scope).run({
    input: { cart_id: cartId, ...(coupon === undefined ? {} : { coupon }) },
  });

/** Answers a checked bag: its view, or `no_bag`. Never cached. */
export async function answerChecked(
  req: MedusaStoreRequest,
  res: MedusaResponse,
  cartId: string,
  result: BagCheck,
): Promise<void> {
  if (!result.found) {
    refuse(res, "no_bag");
    return;
  }
  res.setHeader("cache-control", "no-store");
  res.json(await readBagView(req.scope, cartId, result.lines, req.locale, result.codes));
}
