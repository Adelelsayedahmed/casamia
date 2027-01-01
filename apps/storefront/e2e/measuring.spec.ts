import type { BrowserContext, Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, nileSofa, setFees, setting, signIn } from "./admin";
import { ownAddress } from "./account";
import { cashOnDelivery, expect, fits, test } from "./fixtures";
import { BASE_URL } from "./site";
import { type Storefront, startStorefront } from "./storefront";

// Feature 006 T032, US4, quickstart Phase 3, SC-004, SC-005, FR-013 to FR-019: what leaves the
// browser for Google and Meta by each choice, on a storefront of its own with test numbers. Both are
// answered here, so nothing reaches them. In place of Google's script, one that does what the real
// one was seen to do (T038): it reads its list, asks its off switch before it takes each event, calls
// back once it has it, and sends what it took a while later, or as the page goes, with the address
// and the referrer it was given.
test.describe.configure({ mode: "serial", timeout: 120_000 });

const GA = "G-TEST12345";
const PIXEL = "1234567890123456";
const GOOGLE_SCRIPT = `(() => {
  const said = {};
  const read = (call) => {
    const [what, name, more] = call;
    if (what === "set") Object.assign(said, name);
    if (what !== "event" || window["ga-disable-${GA}"] === true) return;
    document.cookie = "_ga=GA1.1.1.1; Path=/";
    const { event_callback: done, items, ...rest } = more;
    const sent = { en: name, dl: said.page_location, dr: said.page_referrer, dt: document.title };
    for (const [key, value] of Object.entries(rest)) sent["ep." + key] = String(value);
    if (items) sent.items = JSON.stringify(items);
    taken.push(sent);
    setTimeout(send, 1000);
    done?.();
  };
  const taken = [];
  const send = () => {
    for (const sent of taken.splice(0)) {
      const address = "https://www.google-analytics.com/g/collect?" + new URLSearchParams(sent);
      fetch(address, { mode: "no-cors", keepalive: true });
    }
  };
  addEventListener("pagehide", send);
  const list = window.dataLayer;
  list.forEach(read);
  list.push = (call) => { read(call); return Array.prototype.push.call(list, call); };
})();`;

let storefront: Storefront;
let admin: Admin;
let feesBefore: Fee[];
let sofa: string;

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  sofa = (await nileSofa(admin)).variant;
  storefront = await startStorefront(3210, setting("MEDUSA_BACKEND_URL"), {
    GA_MEASUREMENT_ID: GA,
    META_PIXEL_ID: PIXEL,
  });
});
test.afterAll(async () => {
  storefront.process.kill();
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** A visitor of that storefront, and everything asked of Google and Meta. */
async function visitor(browser: { newContext: (options: object) => Promise<BrowserContext> }) {
  const context = await browser.newContext({
    baseURL: storefront.url,
    extraHTTPHeaders: ownAddress(),
    viewport: { width: 1440, height: 900 },
  });
  const asked: URL[] = [];
  await context.route(
    /(google|googletagmanager|google-analytics|doubleclick|facebook)\.(com|net)\//,
    async (route) => {
      const url = new URL(route.request().url());
      asked.push(url);
      if (url.pathname === "/gtag/js") {
        await route.fulfill({ contentType: "text/javascript", body: GOOGLE_SCRIPT });
      } else await route.fulfill({ status: 204 });
    },
  );
  const sent = (host: string, name: string) =>
    asked.flatMap((url) => (url.hostname === host ? (url.searchParams.get(name) ?? []) : []));
  return {
    context,
    page: await context.newPage(),
    asked,
    /** The events of each, in order. */
    google: () => sent("www.google-analytics.com", "en"),
    meta: () => sent("www.facebook.com", "ev"),
    cookies: async () => (await context.cookies()).map(({ name }) => name),
  };
}
type Visitor = Awaited<ReturnType<typeof visitor>>;

const notice = (page: Page) => page.getByRole("region", { name: "Cookies" });
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
/** Long enough for a script that would load once the page is at rest. */
const rest = (page: Page) => page.waitForTimeout(3_500);
const THEIRS = /^_(ga|gcl|fb)/;

/** Nothing was asked of Google or Meta, and no cookie of theirs is there. */
async function untold({ asked, cookies }: Visitor) {
  expect(asked.map(String)).toEqual([]);
  expect((await cookies()).filter((name) => THEIRS.test(name))).toEqual([]);
}

test("before the answer, and after a no, nothing is sent or stored", async ({ browser }) => {
  const nour = await visitor(browser);
  const { page } = nour;
  await page.goto("/en?utm_source=ig&fbclid=abc");
  await expect(notice(page)).toBeVisible();
  // The page can be used with it open.
  await page.getByRole("link", { name: "Search", exact: true }).first().click();
  await rest(page);
  await untold(nour);

  await press(page, "Decline");
  await expect(notice(page)).toHaveCount(0);
  for (const path of ["/en/products/nile-sofa", "/ar/shop", "/en"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
  }
  await rest(page);
  await expect(page.getByRole("region", { name: "Cookies" })).toHaveCount(0);
  await untold(nour);
  const [choice] = (await nour.context.cookies()).filter(({ name }) => name === "casamia_consent");
  // For 6 months, by the shop's own answer.
  expect(choice?.value).toMatch(/^1\.00\./);
  expect((choice?.expires ?? 0) * 1_000 - Date.now()).toBeGreaterThan(180 * 86_400_000);
  await nour.context.close();
});

test("each yes alone is for its own service, and taken back it stops at once", async ({
  browser,
}) => {
  const karim = await visitor(browser);
  const { page } = karim;
  await page.goto("/en/products/nile-sofa?utm_source=ig&x=private");
  await press(page, "Choose");
  await page.getByRole("switch", { name: /Google Analytics/ }).check();
  await press(page, "Save");
  await expect.poll(karim.google).toEqual(["page_view", "view_item"]);
  expect(karim.meta()).toEqual([]);
  const seen = karim.asked.find((url) => url.searchParams.get("en") === "view_item");
  expect(seen?.searchParams.get("dl")).toBe(
    `${storefront.url}/en/products/nile-sofa?utm_source=ig`,
  );
  expect(JSON.parse(seen?.searchParams.get("items") ?? "")).toEqual([
    { item_id: "nile-sofa", item_name: "Nile sofa", price: 68_000, quantity: 1 },
  ]);

  // The other yes instead, from the footer, in Arabic.
  await page.goto("/ar/shop");
  await expect.poll(karim.google).toHaveLength(3);
  await press(page, "خيارات ملفات تعريف الارتباط");
  await page.getByRole("switch", { name: /Google Analytics/ }).uncheck();
  await page.getByRole("switch", { name: /Meta/ }).check();
  await press(page, "حفظ");
  await expect.poll(karim.meta).toEqual(["PageView"]);
  expect((await karim.cookies()).filter((name) => THEIRS.test(name))).toEqual(["_fbp"]);
  await page.goto("/en/sale");
  await expect.poll(karim.meta).toEqual(["PageView", "PageView"]);
  expect(karim.google()).toHaveLength(3);

  // And none.
  await press(page, "Cookie choices");
  await page.getByRole("switch", { name: /Meta/ }).uncheck();
  await press(page, "Save");
  await page.goto("/en/looks");
  await rest(page);
  expect([karim.google().length, karim.meta().length]).toEqual([3, 2]);
  expect((await karim.cookies()).filter((name) => THEIRS.test(name))).toEqual([]);
  await karim.context.close();
});

test("a no given in one tab holds in the others, and a yes given later says what brought her", async ({
  browser,
}) => {
  const nour = await visitor(browser);
  const { page } = nour;
  await page.goto("/en?utm_source=ig&fbclid=abc");
  await page.getByRole("contentinfo").getByRole("link", { name: "Returns" }).click();
  await expect(page).toHaveURL(/\/en\/help\/returns$/);
  await press(page, "Accept");
  await expect.poll(nour.meta).toEqual(["PageView"]);
  await expect.poll(nour.google).toEqual(["page_view"]);
  const landed = `${storefront.url}/en/help/returns?utm_source=ig&fbclid=abc`;
  for (const url of nour.asked.filter(({ pathname }) => pathname !== "/gtag/js")) {
    expect(url.searchParams.get("dl")).toBe(landed);
  }

  const other = await nour.context.newPage();
  await other.goto("/en/help/care");
  await expect.poll(nour.meta).toHaveLength(2);
  await press(other, "Cookie choices");
  for (const one of await other.getByRole("switch").all()) await one.uncheck();
  await press(other, "Save");
  await rest(other);
  const before = nour.asked.length;
  await page.getByRole("contentinfo").getByRole("link", { name: "Warranty" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Warranty" })).toBeVisible();
  await rest(page);
  expect(nour.asked.length).toBe(before);
  expect((await nour.cookies()).filter((name) => THEIRS.test(name))).toEqual([]);
  await nour.context.close();
});

/** Mona with a yes to both, the sofa in the bag and her details saved, on checkout. */
async function mona(browser: Parameters<typeof visitor>[0], step: string) {
  const shopper = await visitor(browser);
  const { page } = shopper;
  const email = `mona+measured${step}${String(Date.now())}@example.com`;
  await page.goto("/en/help/returns");
  await press(page, "Accept");
  await expect.poll(shopper.google).toEqual(["page_view"]);
  const call = async (path: string, data: unknown) => {
    const answer = await page.request.post(`${path}?locale=en`, { data });
    expect(answer.status(), path).toBeLessThan(300);
  };
  await call("/api/bag/lines", { variantId: sofa, quantity: 1 });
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
  await page.goto("/en/checkout");
  return shopper;
}

/** The order's page: silent, and everything said before it holds nothing of hers. */
async function countedOnce({ page, asked, google, meta }: Visitor) {
  await expect(page).toHaveURL(/\/en\/orders\/[^/]+\/[^/?]+\?placed=1$/, { timeout: 30_000 });
  await expect(page.getByRole("heading", { level: 1, name: "Thank you, Mona." })).toBeVisible();
  const [, id = "", key = ""] = /\/orders\/([^/]+)\/([^/?]+)/.exec(page.url()) ?? [];
  const number = /\d+/.exec(
    (await page.getByRole("heading", { level: 2, name: /^Order \d+$/ }).textContent()) ?? "",
  )?.[0];
  await rest(page);
  // What Google's script took at checkout has left by now.
  const before = asked.length;
  await page.reload();
  const address = page.url().replace("?placed=1", "");
  await page.goto(address);
  // The same order, its address spelled otherwise, and one that is none.
  await page.goto(address.replace("/orders/", "/%6Frders/"));
  await page.goto(address.replace("/en/", "/fr/"));
  await rest(page);
  expect(asked.length, "the order's page is silent").toBe(before);
  // The next public page is told, and doesn't say where she was.
  await page.goto("/en/shop");
  await expect.poll(() => asked.length).toBeGreaterThan(before);
  await rest(page);

  expect(google().filter((name) => name === "purchase")).toHaveLength(1);
  expect(meta().filter((name) => name === "Purchase")).toHaveLength(1);
  const said = (name: string, value: string) =>
    asked.find((url) => url.searchParams.get(name) === value)?.searchParams;
  const purchase = said("en", "purchase");
  expect([purchase?.get("ep.transaction_id"), purchase?.get("ep.value")]).toEqual([
    number,
    "69500",
  ]);
  const metas = said("ev", "Purchase");
  expect([metas?.get("eid"), metas?.get("cd[value]"), metas?.get("cd[currency]")]).toEqual([
    number,
    "69500",
    "EGP",
  ]);
  const everything = asked.map((url) => decodeURIComponent(url.href)).join("\n");
  for (const hers of [id, key, "Mona", "Hassan", "example.com", "1012345678", "Smouha", "Fawzy"]) {
    expect(everything, hers).not.toContain(hers);
  }
  return everything;
}

test("an order to pay on delivery is counted once, and its page is silent", async ({ browser }) => {
  const shopper = await mona(browser, "cash");
  const { page } = shopper;
  await cashOnDelivery(page, "en").check();
  await press(page, "Place order");
  await countedOnce(shopper);
  expect(shopper.google()).toContain("begin_checkout");
  await shopper.context.close();
});

test("an order paid online is counted once, without what Paymob put in the address", async ({
  browser,
}) => {
  const shopper = await mona(browser, "online");
  const { page } = shopper;
  // Paid, Paymob sends her back to the shop the backend knows; here, to this storefront.
  await page.route(`${setting("PAYMOB_STAND_IN_URL")}/**`, async (route) => {
    const response = await route.fetch({ maxRedirects: 0 });
    const headers = response.headers();
    const back = headers.location?.replace(BASE_URL, storefront.url);
    if (back?.startsWith(storefront.url)) expect(back).toMatch(/\/en\/checkout\/paying\?.*hmac=/);
    await route.fulfill({ response, headers: back ? { ...headers, location: back } : headers });
  });
  await press(page, "Place order and pay");
  await page.getByRole("button", { name: "Pay", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`^${storefront.url}/en/`));
  const everything = await countedOnce(shopper);
  expect(everything).toContain(`dl=${storefront.url}/en/checkout/paying&`);
  expect(everything).not.toMatch(/hmac|success=|4242/);
  // Nor that she came from there: the sale is the advert's that brought her.
  expect(everything).not.toContain(setting("PAYMOB_STAND_IN_URL"));
  await shopper.context.close();
});

test("the notice passes axe and fits at every width, asking and choosing", async ({ browser }) => {
  const { page, context } = await visitor(browser);
  await page.goto("/en/help/care");
  await expect(notice(page)).toBeVisible();
  await fits(page, "the notice");
  await press(page, "Choose");
  await fits(page, "the notice's switches");
  await page.goto("/ar/help/care");
  await expect(page.getByRole("region", { name: "ملفات تعريف الارتباط" })).toBeVisible();
  await fits(page, "the notice in Arabic");
  // The end of the page can be read above it.
  await page.keyboard.press("End");
  const terms = page.getByRole("contentinfo").getByRole("link", { name: "الشروط", exact: true });
  const strip = page.getByRole("region", { name: "ملفات تعريف الارتباط" });
  await expect(async () => {
    const [link, over] = [await terms.boundingBox(), await strip.boundingBox()];
    expect((link?.y ?? 0) + (link?.height ?? 0)).toBeLessThanOrEqual(over?.y ?? 0);
  }).toPass();
  await context.close();
});

test("without an account set up there is no notice and no Cookie choices", async ({ page }) => {
  await page.goto("/en");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Privacy" })).toBeVisible();
  await expect(notice(page)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Cookie choices" })).toHaveCount(0);
});
