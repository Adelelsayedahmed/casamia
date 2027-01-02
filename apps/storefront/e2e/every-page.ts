// Every kind of public page, once (feature 006 T063, FR-033, research R11): the speed check, axe, the
// larger text and the widths all go through this one list, and every-page.spec.ts fails when the site
// has a page that is not in it.
import type { APIRequestContext, Browser, BrowserContextOptions, Page } from "@playwright/test";
import { emailFor, shopper, signIn } from "./account";
import { type Admin, markDelivered, nileSofa, onlyVariant } from "./admin";
import { expect, type Locale } from "./fixtures";
import { addToBag, askFor, giveDetails, placeBag, placeSofa } from "./orders";

/** What the pages of one customer are about, made for the test. */
interface Made {
  /** The page of an order of glasses, delivered, so it can be sent back; and its id. */
  order: string;
  delivered: string;
  /** The id of an order of theirs on its way. */
  ordered: string;
  /** The page of a payment the team asked for, and of one being paid on Paymob's page. */
  request: string;
  paying: string;
}

/** Who opens it: a customer signed in with a piece in their bag, or one paying on Paymob's page. */
type Who = "customer" | "payer";

interface KindOfPage {
  /** Its folder in src/app/[locale]; "not-found" for an address the shop doesn't have. */
  route: string;
  /** One such page, after the language. */
  path: string | ((made: Made) => string);
  /** The customer unless it says otherwise. */
  who?: Who;
}

export const EVERY_PAGE: readonly KindOfPage[] = [
  { route: "", path: "" },
  { route: "shop", path: "/shop" },
  { route: "shop/[handle]", path: "/shop/furniture" },
  { route: "collections/[handle]", path: "/collections/quiet-linen" },
  { route: "sale", path: "/sale" },
  { route: "products/[handle]", path: "/products/nile-sofa" },
  { route: "search", path: "/search?q=oak" },
  { route: "looks", path: "/looks" },
  { route: "help/[page]", path: "/help/returns" },
  { route: "terms", path: "/terms" },
  { route: "privacy", path: "/privacy" },
  { route: "coming-soon", path: "/coming-soon" },
  { route: "bag", path: "/bag" },
  { route: "checkout", path: "/checkout" },
  { route: "checkout/paying", path: "/checkout/paying", who: "payer" },
  { route: "orders/[id]/[key]", path: ({ order }) => order },
  { route: "orders/[id]/[key]/return", path: ({ order }) => `${order}/return` },
  { route: "pay/[id]/[key]", path: ({ request }) => request },
  { route: "pay/[id]/[key]/done", path: ({ paying }) => `${paying}/done`, who: "payer" },
  { route: "account", path: "/account" },
  { route: "account/addresses", path: "/account/addresses" },
  { route: "account/wishlist", path: "/account/wishlist" },
  { route: "account/orders/[id]", path: ({ ordered }) => `/account/orders/${ordered}` },
  {
    route: "account/orders/[id]/return",
    path: ({ delivered }) => `/account/orders/${delivered}/return`,
  },
  { route: "account/sign-in", path: "/account/sign-in" },
  { route: "account/sign-in/link", path: "/account/sign-in/link?email=mona%40example.com&key=old" },
  { route: "newsletter/unsubscribe", path: "/newsletter/unsubscribe?e=mona%40example.com" },
  { route: "not-found", path: "/no-such-page" },
];

type State = Exclude<BrowserContextOptions["storageState"], string | undefined>;
export interface OpenPage {
  route: string;
  /** Its address, with the language. */
  path: string;
  /** The cookies of who opens it. */
  state: State;
}

/** One of the shop's own routes that starts a payment, as its pages call it. */
async function startPaying(page: Page, path: string, locale: Locale, data: object) {
  const answer = await page.request.post(`${path}?locale=${locale}`, { data });
  expect(answer.status(), path).toBe(200);
}

/**
 * Every kind of page, ready to open: makes the two customers, their bags, orders and payments first.
 * Alexandria's fee must be EGP 1,500, and the shop take payments online.
 */
export async function everyPage(
  browser: Browser,
  api: APIRequestContext,
  admin: Admin,
  locale: Locale,
): Promise<OpenPage[]> {
  const sofa = (await nileSofa(admin)).variant;
  const glasses = await onlyVariant(admin, "rosetta-glasses");
  const after = (address: string) => address.replace(/^.*?\/(en|ar)\//, "/");

  const customer = await shopper(browser);
  await signIn(customer.page, api, locale, emailFor("every", locale, String(Date.now())));
  await addToBag(customer.page, locale, [glasses]);
  const bought = await placeBag(customer.page, admin, locale, "everyglasses", 2_700);
  await markDelivered(admin, bought.id, 2_700);
  const ordered = await placeSofa(customer.page, admin, sofa, locale, "everysofa");
  const request = await askFor(admin, ordered, 20_000);
  await addToBag(customer.page, locale, [sofa]);

  const payer = await shopper(browser);
  const asked = await placeSofa(payer.page, admin, sofa, locale, "everypaying");
  const paying = after(await askFor(admin, asked, 20_000));
  await startPaying(payer.page, `/api${paying}`, locale, {});
  await addToBag(payer.page, locale, [sofa]);
  await giveDetails(payer.page, locale, "everypayer");
  await startPaying(payer.page, "/api/checkout/place", locale, {
    expectedTotal: 69_500,
    payment: "online",
  });

  const states = {
    customer: await customer.context.storageState(),
    payer: await payer.context.storageState(),
  };
  await customer.context.close();
  await payer.context.close();
  const made: Made = {
    order: after(bought.path),
    delivered: bought.id,
    ordered: ordered.id,
    request: after(request),
    paying,
  };
  return EVERY_PAGE.map(({ route, path, who = "customer" }) => ({
    route,
    path: `/${locale}${typeof path === "string" ? path : path(made)}`,
    state: states[who],
  }));
}
