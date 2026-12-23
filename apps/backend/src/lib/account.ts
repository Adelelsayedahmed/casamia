// The signed-in customer's account (contracts/store-api.md "Accounts", FR-034, research R10,
// R11): its orders, the orders placed with its email as a guest, and its open bag.
import type { AuthenticatedMedusaRequest } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { type OrderStatus, orderStatus, orderTotals, readOrders } from "./order-view";

/** The signed-in customer: their id, and their email in lower case. */
export interface Account {
  id: string;
  email: string;
}

/**
 * The customer Medusa's `authenticate` found for this request. An account's email is the one that
 * signed in (src/api/checks/account-email.ts), and Medusa's store routes cannot change it.
 */
export async function accountOf(req: AuthenticatedMedusaRequest): Promise<Account> {
  const customer = await req.scope
    .resolve(Modules.CUSTOMER)
    .retrieveCustomer(req.auth_context.actor_id);
  return { id: customer.id, email: customer.email.toLowerCase() };
}

/** Whether the order is the account's: placed signed in, or placed with its email (FR-034). */
export const isAccountOrder = (
  order: { customer_id: string | null; email: string | null },
  account: Account,
): boolean => order.customer_id === account.id || order.email?.toLowerCase() === account.email;

/** `text` matched as itself by Postgres' ILIKE: its wildcards escaped. */
const literally = (text: string) => text.replace(/[\\%_]/g, (c) => `\\${c}`);

/** An order in the account's list (contracts/store-api.md "Accounts"). */
export interface OrderSummary {
  id: string;
  number: number;
  placedAt: string;
  status: OrderStatus;
  total: number;
}

/** The account's orders and its email's guest orders, newest first. */
export async function accountOrders(
  container: MedusaContainer,
  account: Account,
): Promise<OrderSummary[]> {
  const orders = await readOrders(container, {
    is_draft_order: false,
    $or: [{ customer_id: account.id }, { email: { $ilike: literally(account.email) } }],
  });
  return orders
    .filter((order) => isAccountOrder(order, account))
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))
    .map((order) => ({
      id: order.id,
      number: order.display_id,
      placedAt: new Date(order.created_at).toISOString(),
      status: orderStatus(order).status,
      total: orderTotals(order).total,
    }));
}

/** The account's open bag: its newest cart not yet ordered, or null (research R11). */
export async function accountBag(
  container: MedusaContainer,
  customerId: string,
): Promise<string | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["id", "created_at"],
    filters: { customer_id: customerId, completed_at: null },
  });
  const carts = data as { id: string; created_at: string | Date }[];
  const [newest] = [...carts].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
  );
  return newest?.id ?? null;
}
