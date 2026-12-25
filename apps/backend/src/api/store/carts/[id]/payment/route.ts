import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../lib/bag-answers";
import { allows, type LimitCache, PAYMENT_STATE, record } from "../../../../../lib/limits";
import { holdOf, startedAt } from "../../../../../lib/payment-hold";
import { PaymobUnavailable } from "../../../../../modules/paymob/client";
import { placedOrder } from "../../../../../workflows/place-order";
import { askAboutHold } from "../../../../../workflows/pay-online/ask";
import {
  type HoldCart,
  paymobSessions,
  readHoldCart,
} from "../../../../../workflows/pay-online/hold";

/** How long the return page waits for Paymob's notice before the shop asks Paymob itself. */
const ASK_AFTER_MS = 20_000;

/**
 * Where the bag's payment stands, for the page Paymob sends the shopper back to (contracts/
 * store-api.md `GET /store/carts/:id/payment`, research R6): `placed` with the order, `pending`
 * until Paymob answers, `failed` when declined or let go of, `none`. Nothing in the request is read
 * as an answer: 20 seconds after the attempt started, the shop asks Paymob itself. 60 an hour per
 * bag.
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const cartId = req.params.id as string;
  const cache = req.scope.resolve<LimitCache>(Modules.CACHE);
  res.setHeader("cache-control", "no-store");
  if (!(await allows(cache, PAYMENT_STATE, cartId))) {
    refuse(res, "too_many_asks");
    return;
  }
  await record(cache, PAYMENT_STATE, cartId);
  const found = await readHoldCart(req.scope, cartId);
  if (found === null) {
    refuse(res, "no_bag");
    return;
  }
  let cart: HoldCart = found;
  const hold = holdOf(cart.metadata);
  if (cart.order === null && hold !== null && Date.now() - startedAt(hold) >= ASK_AFTER_MS) {
    try {
      await askAboutHold(req.scope, cartId);
    } catch (error) {
      if (!(error instanceof PaymobUnavailable)) throw error;
    }
    // The bag found above is still there: a bag is never deleted.
    cart = (await readHoldCart(req.scope, cartId)) as HoldCart;
  }
  if (cart.order !== null) {
    res.json({ state: "placed", ...(await placedOrder(req.scope, cart.order.id)) });
    return;
  }
  const open = holdOf(cart.metadata);
  if (open !== null) {
    res.json({ state: "pending", until: open.until });
    return;
  }
  res.json({ state: paymobSessions(cart).length > 0 ? "failed" : "none" });
}
