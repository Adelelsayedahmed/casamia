// Orders placed for the tests that follow them (feature 003): Mona's Nile sofa to Alexandria,
// EGP 69,500, through the storefront's own routes as the checkout page does (checkout.spec.ts
// places through the page). Alexandria's fee must be EGP 1,500.
import { type Page } from "@playwright/test";
import type { Admin } from "./admin";
import { expect, type Locale } from "./fixtures";

export interface Placed {
  /** The order page's path, without `?placed=1`. */
  path: string;
  id: string;
  number: string;
  email: string;
}

/** Places the sofa (`variant`) for a fresh email tagged `tag`, in `locale`. */
export async function placeSofa(
  page: Page,
  admin: Admin,
  variant: string,
  locale: Locale,
  tag: string,
): Promise<Placed> {
  const email = `mona+${tag}${locale}${String(Date.now())}@example.com`;
  const call = async (path: string, data: unknown) => {
    const answer = await page.request.post(`${path}?locale=${locale}`, { data });
    expect(answer.status(), path).toBeLessThan(300);
    return (await answer.json()) as unknown;
  };
  await call("/api/bag/lines", { variantId: variant, quantity: 1 });
  await call("/api/checkout/details", {
    name: "Mona Hassan",
    mobile: "+201012345678",
    email,
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "",
    apartment: "",
    landmark: "",
  });
  const { address } = (await call("/api/checkout/place", { expectedTotal: 69_500 })) as {
    address: string;
  };
  const path = address.replace(/\?placed=1$/, "");
  const id = decodeURIComponent(path.split("/")[3] as string);
  const order = await admin.api.get(`/admin/orders/${id}`, {
    ...admin.owner,
    params: { fields: "display_id" },
  });
  const { display_id } = ((await order.json()) as { order: { display_id: number } }).order;
  return { path, id, number: String(display_id), email };
}

/** The team asks for `amount` of the order (feature 004): the link the customer pays it with. */
export async function askFor(admin: Admin, order: Placed, amount: number): Promise<string> {
  const answer = await admin.api.post(`/admin/orders/${order.id}/payment-requests`, {
    ...admin.owner,
    data: { amount },
  });
  expect(answer.status()).toBe(201);
  const { money } = (await answer.json()) as { money: { request: { link: string } } };
  return money.request.link;
}
