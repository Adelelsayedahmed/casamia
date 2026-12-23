import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../../../../../lib/bag-answers";
import { joinBag } from "../../../../../../lib/join-bag";
import { BAG_WAIT } from "../../../../carts/[id]/answer-bag";
import { JoinBag } from "./validators";

/**
 * The device's bag joins the account's on signing in (contracts/store-api.md "Accounts", research
 * R11), and the answer is the account's bag. One join per account at a time, so two devices
 * signing in at once never make two bags. A bag not there, ordered or another account's answers
 * `no_bag`.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = JoinBag.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const customerId = req.auth_context.actor_id;
  const cartId = await req.scope
    .resolve(Modules.LOCKING)
    .execute(
      `casamia-account-bag:${customerId}`,
      () => joinBag(req.scope, customerId, body.data.cart_id),
      { timeout: BAG_WAIT },
    );
  if (cartId === null) {
    refuse(res, "no_bag");
    return;
  }
  res.json({ cartId });
}
