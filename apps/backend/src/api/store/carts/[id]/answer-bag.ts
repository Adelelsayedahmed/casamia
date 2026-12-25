import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../lib/bag-answers";
import { type BagCodes, type BagView, readBagView } from "../../../../lib/bag-view";
import { holdOf } from "../../../../lib/payment-hold";
import { type BagCheck, bagCheckWorkflow, planBagCheck } from "../../../../workflows/bag-check";
import { readCart } from "../../../../workflows/bag-check/facts";

/** How long a request for a bag waits for another on the same bag, in seconds. */
export const BAG_WAIT = 30;

/**
 * The shopper's address: the first one in X-Forwarded-For, which Caddy sets on every request it
 * passes on and the storefront sends on (research R7), else the connection's.
 */
export function clientAddress(req: MedusaStoreRequest): string {
  // Node joins a repeated X-Forwarded-For into one header, in order.
  const first = req.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first === undefined || first === "" ? (req.ip as string) : first;
}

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
  const result = await req.scope.resolve(Modules.LOCKING).execute(
    cartId,
    async () => {
      // A bag being paid is not changed (feature 004, D33): it answers as it was held.
      if (await isHeld(req.scope, cartId)) return null;
      return (await checkBag(req, cartId, coupon)).result;
    },
    { timeout: BAG_WAIT },
  );
  if (result === null) {
    const bag = await heldBagView(req.scope, cartId, req.locale);
    if (coupon === undefined) {
      res.setHeader("cache-control", "no-store");
      res.json(bag);
    } else refuse(res, "payment_open", { bag });
    return;
  }
  await answerChecked(req, res, cartId, result);
}

/** Whether a payment is open for the bag (D33). */
export async function isHeld(container: MedusaContainer, cartId: string): Promise<boolean> {
  const cart = await readCart(container, cartId);
  return holdOf(cart?.metadata) !== null;
}

/**
 * The bag while it is being paid, changing nothing: the lines as held (their pieces are set aside
 * for it, so each can be ordered), and the codes as their discounts stand on it.
 */
export async function heldBagView(
  container: MedusaContainer,
  cartId: string,
  locale: string | undefined,
): Promise<BagView> {
  const plan = await planBagCheck(container, cartId);
  const lines = Object.fromEntries(
    Object.entries(plan.lines).map(([id, line]) => [id, { ...line, unavailable: null }]),
  );
  return readBagView(container, cartId, lines, locale, await heldCodes(container, cartId));
}

/** The codes on a held bag, as its discounts stand (the check would count the hold's own use). */
async function heldCodes(container: MedusaContainer, cartId: string): Promise<BagCodes> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: [
      "metadata",
      "items.adjustments.amount",
      "items.adjustments.code",
      "shipping_methods.adjustments.code",
    ],
    filters: { id: cartId },
  });
  // The bag is held, so it is there; Medusa answers each list asked for, empty when there is none.
  const [cart] = data as unknown as [
    {
      metadata: Record<string, unknown>;
      items: { adjustments: { amount: unknown; code: string | null }[] }[];
      shipping_methods: { adjustments: { code: string | null }[] }[];
    },
  ];
  const kept = cart.metadata.code;
  const code = typeof kept === "string" && kept !== "" ? kept : null;
  const discount = cart.items
    .flatMap((item) => item.adjustments)
    .filter((adjustment) => adjustment.code === code)
    .reduce((sum, adjustment) => sum + Number(adjustment.amount), 0);
  const waiver = cart.shipping_methods.flatMap((m) => m.adjustments)[0];
  return {
    code,
    coupon: code !== null && discount > 0 ? { code, discount } : null,
    waivedBy: waiver?.code ?? null,
    removed: null,
  };
}

/**
 * Runs the bag check; with `coupon`, the shopper's code is set (null removes it). With `plan`, the
 * plan just made under the bag's lock is used.
 */
export const checkBag = (
  req: MedusaStoreRequest,
  cartId: string,
  coupon?: string | null,
  plan?: BagCheck,
) =>
  bagCheckWorkflow(req.scope).run({
    input: {
      cart_id: cartId,
      ...(coupon === undefined ? {} : { coupon }),
      ...(plan === undefined ? {} : { plan }),
    },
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
