import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { accountBag } from "../../../../../lib/account";

/**
 * The account's open bag (contracts/store-api.md "Accounts", research R11): its newest cart not
 * yet ordered, so the bag follows the account to every device. Never cached.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  res.json({ cartId: await accountBag(req.scope, req.auth_context.actor_id) });
}
