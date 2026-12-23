import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { accountOf, isAccountOrder } from "../../../../../../lib/account";
import { refuse } from "../../../../../../lib/bag-answers";
import { orderView, readOrder } from "../../../../../../lib/order-view";

/**
 * One of the account's orders (contracts/store-api.md "Accounts", FR-034): its `OrderView`, if it
 * was placed from the account or with its email; any other order answers `not_found`. Never cached.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const [order, account] = await Promise.all([
    readOrder(req.scope, req.params.id as string),
    accountOf(req),
  ]);
  if (order === null || !isAccountOrder(order, account)) {
    refuse(res, "no_order");
    return;
  }
  res.json(await orderView(req.scope, order, req.locale));
}
