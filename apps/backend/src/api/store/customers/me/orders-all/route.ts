import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { accountOf, accountOrders } from "../../../../../lib/account";

/**
 * The account's orders and the orders placed with its email, newest first (contracts/store-api.md
 * "Accounts", FR-034). Medusa's `authenticate` on /store/customers/me… answers 401 without a
 * signed-in customer. Never cached.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  res.json(await accountOrders(req.scope, await accountOf(req)));
}
