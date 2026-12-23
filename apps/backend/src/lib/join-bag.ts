// Signing in with a bag on the device (research R11): nothing a shopper chose is lost. An account
// without an open bag takes the device's (Medusa's `transferCartCustomerWorkflow`); an account with
// one gets the device's lines added, the same choice adding its quantities up to 99, and the
// device's bag is dropped.
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { transferCartCustomerWorkflow } from "@medusajs/medusa/core-flows";
import { addBagLineWorkflow } from "../workflows/add-bag-line";
import { type CartRecord, readCart, toBagLine } from "../workflows/bag-check/facts";
import { accountBag } from "./account";
import { customSizeOf, matchingLine } from "./bag-check";
import { inBagOrder } from "./order-view";

/** The most of one choice a line holds (FR-004). */
const LINE_MOST = 99;

interface DeviceBag {
  id: string;
  customer_id: string | null;
  customer: { has_account: boolean } | null;
}

/**
 * Joins the device's bag to the account's and answers the account's bag; null when the device's
 * bag is not there, was ordered, or is another account's. Run under the account's lock.
 */
export async function joinBag(
  container: MedusaContainer,
  customerId: string,
  deviceCartId: string,
): Promise<string | null> {
  const device = await readCart(container, deviceCartId);
  if (device === null) return null;
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "cart",
    fields: ["id", "customer_id", "customer.has_account"],
    filters: { id: deviceCartId },
  });
  const owner = (data as DeviceBag[])[0] as DeviceBag;
  if (owner.customer_id === customerId) return deviceCartId;
  // A guest's checkout gives the bag a guest customer; an account's bag stays its own.
  if (owner.customer?.has_account === true) return null;
  const own = await accountBag(container, customerId);
  if (own === null) {
    await transferCartCustomerWorkflow(container).run({
      input: { id: deviceCartId, customer_id: customerId },
    });
    return deviceCartId;
  }
  await addLines(container, own, device);
  await container.resolve(Modules.CART).softDeleteCarts([deviceCartId]);
  return own;
}

/** Adds the device's lines to the account's bag, in the order they went in; refused ones stay out. */
async function addLines(container: MedusaContainer, own: string, device: CartRecord) {
  const lines = inBagOrder(
    device.items.map((item) => ({ ...item, created_at: new Date(item.created_at).toISOString() })),
  );
  for (const line of lines) {
    const size = customSizeOf(line.metadata);
    const bag = (await readCart(container, own)) as CartRecord;
    const held = matchingLine(bag.items.map(toBagLine), line.variant_id, size)?.quantity ?? 0;
    const quantity = Math.min(line.quantity, LINE_MOST - held);
    if (quantity > 0) {
      await addBagLineWorkflow(container).run({
        input: { cart_id: own, variant_id: line.variant_id, quantity, custom_size: size },
      });
    }
  }
}
