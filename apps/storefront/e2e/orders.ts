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

/** One of the storefront's own routes, as its pages call it. */
async function call(page: Page, path: string, locale: Locale, data: unknown): Promise<unknown> {
  const answer = await page.request.post(`${path}?locale=${locale}`, { data });
  expect(answer.status(), path).toBeLessThan(300);
  return answer.json();
}

/** Puts one of each of these pieces (variants) in the bag. */
export async function addToBag(page: Page, locale: Locale, variants: readonly string[]) {
  for (const variantId of variants) {
    await call(page, "/api/bag/lines", locale, { variantId, quantity: 1 });
  }
}

/** Saves Mona's details on the bag, as checkout does, for a fresh email tagged `tag`; answers it. */
export async function giveDetails(page: Page, locale: Locale, tag: string, name = "Mona Hassan") {
  const email = `mona+${tag}${locale}${String(Date.now())}@example.com`;
  await call(page, "/api/checkout/details", locale, {
    name,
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
  return email;
}

/** Places the bag for a fresh email tagged `tag`, in `locale`; it must come to `total`. */
export async function placeBag(
  page: Page,
  admin: Admin,
  locale: Locale,
  tag: string,
  total: number,
  name = "Mona Hassan",
): Promise<Placed> {
  const email = await giveDetails(page, locale, tag, name);
  const { address } = (await call(page, "/api/checkout/place", locale, {
    expectedTotal: total,
  })) as { address: string };
  const path = address.replace(/\?placed=1$/, "");
  const id = decodeURIComponent(path.split("/")[3] as string);
  const order = await admin.api.get(`/admin/orders/${id}`, {
    ...admin.owner,
    params: { fields: "display_id" },
  });
  const { display_id } = ((await order.json()) as { order: { display_id: number } }).order;
  return { path, id, number: String(display_id), email };
}

/** Places the sofa (`variant`) for a fresh email tagged `tag`, in `locale`: EGP 69,500. */
export async function placeSofa(
  page: Page,
  admin: Admin,
  variant: string,
  locale: Locale,
  tag: string,
): Promise<Placed> {
  await addToBag(page, locale, [variant]);
  return placeBag(page, admin, locale, tag, 69_500);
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
