import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { accountOf, isAccountOrder } from "../../../../../../../lib/account";
import { askToCancel } from "../../../../../../../lib/ask-to-cancel";
import { refuse } from "../../../../../../../lib/bag-answers";
import { AskToCancel } from "../../../../../order-pages/[id]/[key]/cancel-request/validators";

/**
 * "Ask to cancel" on the account's order page (contracts/store-api.md "Accounts", FR-022): as the
 * order's private page, for an order of the account or with its email. Answers the order's page
 * (201).
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.setHeader("cache-control", "no-store");
  const body = AskToCancel.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const orderId = req.params.id as string;
  const [{ data }, account] = await Promise.all([
    req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
      entity: "order",
      fields: ["customer_id", "email"],
      filters: { id: orderId },
    }),
    accountOf(req),
  ]);
  const [order] = data as { customer_id: string | null; email: string | null }[];
  if (order === undefined || !isAccountOrder(order, account)) {
    refuse(res, "no_order");
    return;
  }
  await askToCancel(req, res, orderId, body.data.reason);
}
