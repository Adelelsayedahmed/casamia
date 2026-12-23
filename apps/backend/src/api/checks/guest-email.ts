// A guest's email never puts their bag in an account (research R11). Medusa gives a bag that has
// no customer the customer with the email typed at checkout, an account's too; and an account's
// bag is its newest open cart, on every device. So someone typing an account's email would put
// their bag, and the address on it, in that account. A bag with no customer gets a guest customer
// for the email first; Medusa then keeps it. A signed-in shopper's bag already has its customer.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { isEmail } from "../../lib/checkout-details";

/**
 * Mounted without `methods` beside `bagFields`, so it runs before Medusa's own `POST /store/carts`
 * and `POST /store/carts/:id`; other paths and methods pass. Medusa refuses a wrong email itself.
 */
export async function guestEmail(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  if (req.method !== "POST" || req.path !== "/" || email === undefined) {
    next();
    return;
  }
  const cartId = req.params.id;
  // A new bag gets its customer from the token only; the storefront never sends an email here.
  if (cartId === undefined) {
    res
      .status(400)
      .json({ code: "invalid", message: "A bag's email is saved once the bag exists" });
    return;
  }
  if (typeof email !== "string" || !isEmail(email)) {
    next();
    return;
  }
  const { data } = await req.scope.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["customer_id"],
    filters: { id: cartId },
  });
  const [cart] = data as { customer_id: string | null }[];
  if (cart?.customer_id === null) {
    const customers = req.scope.resolve(Modules.CUSTOMER);
    const [guest] = await customers.listCustomers({ email, has_account: false }, { take: 1 });
    const customerId = guest?.id ?? (await customers.createCustomers({ email })).id;
    await req.scope.resolve(Modules.CART).updateCarts(cartId, { customer_id: customerId });
  }
  next();
}
