// Whether an order is the caller's to see and change (feature 003, contracts/store-api.md "Orders" and
// "Accounts"): with the key of its private page, or as an order of the signed-in account. Checked
// outside the order's lock, so nobody else makes its own changes wait.
import type { AuthenticatedMedusaRequest, MedusaStoreRequest } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { accountOf, isAccountOrder } from "./account";
import { keyMatches } from "./order-key";

/** The id of the order whose private page this is; null for a wrong id or key. */
export async function orderByKey(req: MedusaStoreRequest): Promise<string | null> {
  const orderId = req.params.id as string;
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: ["metadata"],
    filters: { id: orderId },
  });
  const [order] = data as { metadata: { page_key_hash?: unknown } | null }[];
  return order !== undefined && keyMatches(req.params.key as string, order.metadata?.page_key_hash)
    ? orderId
    : null;
}

/** The id of an order of the account, or with its email; null for any other. */
export async function orderOfAccount(req: AuthenticatedMedusaRequest): Promise<string | null> {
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
  return order !== undefined && isAccountOrder(order, account) ? orderId : null;
}
