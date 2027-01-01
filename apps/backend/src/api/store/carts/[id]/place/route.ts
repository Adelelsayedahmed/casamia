import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils";
import { type Refusal, refuse } from "../../../../../lib/bag-answers";
import { readCheckedBag } from "../../../../../lib/bag-view";
import { allows, type LimitCache, PLACE_ORDER, record } from "../../../../../lib/limits";
import { rememberTold } from "../../../../../lib/order-progress";
import { rememberTerms } from "../../../../../lib/order-terms";
import { paymobNow } from "../../../../../lib/paymob-now";
import { PaymobUnavailable } from "../../../../../modules/paymob/client";
import { bagCheckWorkflow } from "../../../../../workflows/bag-check";
import { holdBagWorkflow } from "../../../../../workflows/pay-online/hold";
import { BAG_WAIT } from "../../../../../lib/bag-wait";
import { clientAddress, heldBagView, isHeld } from "../answer-bag";
import {
  type PlacedOrder,
  placedOrder,
  placeOrderWorkflow,
} from "../../../../../workflows/place-order";
import { PlaceBag } from "./validators";

type Outcome =
  | { placed: PlacedOrder }
  | { online: { paymobUrl: string; until: string } }
  | { refused: Refusal; extra?: object };

/** Medusa's own total for the bag: what the order will be. */
async function medusaTotal(req: MedusaStoreRequest, cartId: string): Promise<number> {
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["total"],
    filters: { id: cartId },
  });
  return Number((data as { total: unknown }[])[0]?.total);
}

/** Medusa refused the code: another order took its last use while this one was being placed. */
const usedUpWhilePlacing = (error: unknown) =>
  (error as { message?: unknown }).message === "Promotion usage exceeds the limit.";

/** Another bag's hold took the last of a piece while this one was being held (feature 004). */
const soldOutWhileHolding = (error: unknown) =>
  String((error as { message?: unknown }).message).startsWith("Not enough stock available");

/** Paymob could not make the attempt, or paying online is off (contracts/store-api.md). */
const paymobDown = (error: unknown) =>
  error instanceof PaymobUnavailable || (error as { name?: unknown }).name === "PaymobUnavailable";

/** The order made from a bag already placed, if it was. */
async function orderOf(req: MedusaStoreRequest, cartId: string): Promise<string | null> {
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["order.id"],
    filters: { id: cartId },
  });
  const [cart] = data as { order: { id: string } | null }[];
  return cart?.order?.id ?? null;
}

/**
 * Places the bag as one order (contracts/store-api.md "Checkout", research R7). Under the bag's
 * lock: a bag already placed answers its order again (FR-015); otherwise the bag is checked again
 * and refused, changing nothing, when a piece can no longer be ordered, a detail is missing or
 * wrong, its governorate has no fee, its total is not the one the shopper saw (FR-014), or its
 * address placed 10 orders this hour. Medusa's own total must be the bag's, or nothing is placed
 * and the difference is logged. A code whose last use another order took meanwhile answers the
 * bag checked again, without it. What the shopper was told of each piece (made to order or not, and
 * its lead time) is kept on its line first, and goes on to the order (feature 005, D39), as does
 * the wording of the terms and the returns policy they agree to by placing it (feature 006, D46).
 *
 * Paid online (feature 004, research R2, R4): the same checks, then the bag is held for its total
 * and the shopper is sent to Paymob's page; the order is placed when Paymob confirms. Sent again
 * while that page is open, the same page; Paymob down or not set up, `online_unavailable`.
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const body = PlaceBag.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const cartId = req.params.id as string;
  const who = clientAddress(req);
  const cache = req.scope.resolve<LimitCache>(Modules.CACHE);
  const answer = await req.scope.resolve(Modules.LOCKING).execute(
    cartId,
    async (): Promise<Outcome> => {
      const done = await orderOf(req, cartId);
      if (done !== null) return { placed: await placedOrder(req.scope, done) };
      const online = body.data.payment === "online";
      if (await isHeld(req.scope, cartId)) {
        // Feature 004: sent again while Paymob's page is open, the same page (FR-006); cash on
        // delivery, or a page that ran out, waits for the shopper to let go of the payment.
        const bag = await heldBagView(req.scope, cartId, req.locale);
        const { paymobUrl, until } = bag.payment;
        if (online && paymobUrl !== null) return { online: { paymobUrl, until: until as string } };
        return { refused: "payment_open", extra: { bag } };
      }
      if (online && paymobNow() === null) return { refused: "online_unavailable" };
      const { result } = await bagCheckWorkflow(req.scope).run({ input: { cart_id: cartId } });
      if (!result.found) return { refused: "no_bag" };
      const { view, wrong } = await readCheckedBag(
        req.scope,
        cartId,
        result.lines,
        req.locale,
        result.codes,
      );
      if (view.lines.some((line) => line.unavailable !== null)) {
        return { refused: "unavailable", extra: { bag: view } };
      }
      if (wrong.length > 0) return { refused: "details", extra: { fields: wrong } };
      if (view.lines.length > 0 && view.delivery === null) return { refused: "no_delivery" };
      if (view.lines.length === 0 || view.total !== body.data.expected_total) {
        return { refused: "changed", extra: { bag: view } };
      }
      if (!(await allows(cache, PLACE_ORDER, who))) return { refused: "too_many" };
      const charged = await medusaTotal(req, cartId);
      if (charged !== view.total) {
        throw new MedusaError(
          MedusaError.Types.UNEXPECTED_STATE,
          `Bag ${cartId}: Medusa's total ${String(charged)} is not the bag's ${String(view.total)}; nothing was placed`,
        );
      }
      await rememberTerms(req.scope, cartId);
      await rememberTold(req.scope, cartId, result.lines);
      try {
        if (online) {
          const { result: held } = await holdBagWorkflow(req.scope).run({
            input: { cart_id: cartId, locale: body.data.locale, amount: view.total },
          });
          await record(cache, PLACE_ORDER, who);
          return { online: { paymobUrl: held.paymobUrl, until: held.until } };
        }
        const { result: placed } = await placeOrderWorkflow(req.scope).run({
          input: { cart_id: cartId, locale: body.data.locale },
        });
        await record(cache, PLACE_ORDER, who);
        return { placed };
      } catch (error) {
        if (paymobDown(error)) return { refused: "online_unavailable" };
        if (!usedUpWhilePlacing(error) && !soldOutWhileHolding(error)) throw error;
        const { result: again } = await bagCheckWorkflow(req.scope).run({
          input: { cart_id: cartId },
        });
        const { view: now } = await readCheckedBag(
          req.scope,
          cartId,
          again.lines,
          req.locale,
          again.codes,
        );
        return { refused: "changed", extra: { bag: now } };
      }
    },
    { timeout: BAG_WAIT },
  );
  res.setHeader("cache-control", "no-store");
  if ("refused" in answer) {
    refuse(res, answer.refused, answer.extra);
    return;
  }
  if ("online" in answer) {
    res.status(201).json(answer.online);
    return;
  }
  res.json(answer.placed);
}
