import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { PaymobUnavailable } from "../../../../../../modules/paymob/client";
import { placedOrder } from "../../../../../../workflows/place-order";
import { askAboutHold } from "../../../../../../workflows/pay-online/ask";
import { endHold, readHoldCart } from "../../../../../../workflows/pay-online/hold";
import { BAG_WAIT } from "../../../../../../lib/bag-wait";
import { answerBag } from "../../answer-bag";

/**
 * The shopper lets go of the open payment ("Pay on delivery instead", "Change the bag",
 * contracts/store-api.md). Paymob is asked first: a payment already made places the order and
 * answers it (`placed`); otherwise the hold ends, its pieces and code use given back, and the bag is
 * answered. Paymob unreachable: the hold ends all the same, and a payment Paymob confirms later is
 * handled as a late one (research R4).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const cartId = req.params.id as string;
  try {
    await askAboutHold(req.scope, cartId);
  } catch (error) {
    if (!(error instanceof PaymobUnavailable)) throw error;
  }
  const order = await req.scope.resolve(Modules.LOCKING).execute(
    cartId,
    async () => {
      const cart = await readHoldCart(req.scope, cartId);
      if (cart === null) return undefined;
      if (cart.order !== null) return cart.order.id;
      await endHold(req.scope, cart, { cancel: true });
      return null;
    },
    { timeout: BAG_WAIT },
  );
  if (order === undefined) {
    refuse(res, "no_bag");
    return;
  }
  if (order !== null) {
    res.setHeader("cache-control", "no-store");
    res.json({ state: "placed", ...(await placedOrder(req.scope, order)) });
    return;
  }
  await answerBag(req, res);
}
