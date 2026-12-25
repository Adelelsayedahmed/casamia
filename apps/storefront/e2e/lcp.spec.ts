import { type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, setFees, signIn } from "./admin";
import { cashOnDelivery, expect, test } from "./fixtures";

// T103, T065, SC-003, SC-006, research R17: on a mid-range phone over 4G (Lighthouse's mobile
// settings: 4x slower processor, 150 ms latency, 1.6 Mbit/s down), the homepage's hero photo and a
// product page's main photo are each the largest paint and show in under 2.5 s.
// Feature 003 (T146): the bag and checkout show their content in under 2.5 s on that phone
// (SC-011), and a first purchase from a full bag takes under 3 minutes (SC-001).

/** A mid-range phone over 4G, as Lighthouse's mobile settings. */
async function phone(browser: Browser, storageState?: BrowserContextOptions["storageState"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    storageState,
  });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  return { context, page };
}

/** The page's largest paint: when, which element, and whether it is inside `place`. */
const largestPaint = (page: Page, place: string) =>
  page.evaluate(
    (place) =>
      new Promise<{ time: number; inPlace: boolean; tag: string }>((resolve) => {
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1) as PerformanceEntry & { element: Element | null };
          resolve({
            time: last.startTime,
            inPlace: last.element?.closest(place) != null,
            tag: last.element?.tagName ?? "",
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
    place,
  );

for (const { name, path, place } of [
  { name: "the hero photo", path: "", place: "[data-section='hero']" },
  { name: "a product's main photo", path: "/products/nile-sofa", place: "button.snap-start" },
]) {
  test(`${name} is the largest paint, under 2.5 s on a throttled phone`, async ({
    browser,
    siteLocale,
  }) => {
    // Ask for the page once before measuring, in another browser with its own cache, so the server
    // has started and made the page. That browser has an ordinary screen and gets the 640 px wide
    // photo (or smaller). The phone measured below has 3 dots per pixel and asks for the 1200 px one,
    // which the server makes during that visit, so the time includes making it: the slowest case, the
    // first such phone after a release. It is kept that strict on purpose.
    const warm = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await warm.goto(`/${siteLocale}${path}`, { waitUntil: "networkidle" });
    await warm.close();

    const { context, page } = await phone(browser);
    await page.goto(`/${siteLocale}${path}`, { waitUntil: "load" });
    const lcp = await largestPaint(page, place);
    await context.close();
    expect(lcp.tag).toBe("IMG");
    expect(lcp.inPlace).toBe(true);
    expect(lcp.time).toBeLessThan(2500);
  });
}

const words = {
  en: {
    add: "Add to bag",
    close: "Close",
    checkout: "Checkout",
    name: "Full name",
    mobile: "Mobile",
    email: "Email",
    governorate: "Governorate",
    alexandria: "Alexandria",
    city: "City or area",
    street: "Street",
    building: "Building",
    delivery: ["Delivery", "EGP 1,500"],
    place: "Place order",
    thanks: "Thank you, Mona.",
  },
  ar: {
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
    checkout: "إتمام الطلب",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    alexandria: "الإسكندرية",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    delivery: ["التوصيل", "1,500 ج.م"],
    place: "تأكيد الطلب",
    thanks: "شكرًا، Mona.",
  },
} as const;

/** A shopper's bag holding the Nile sofa (its first choice), added from its page as a shopper does. */
async function fullBag(browser: Browser, locale: "en" | "ar") {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto(`/${locale}/products/nile-sofa`);
  await page.getByRole("button", { name: words[locale].add }).click();
  await page.getByRole("dialog").getByRole("button", { name: words[locale].close }).click();
  const state = await context.storageState();
  await context.close();
  return state;
}

// Measured first (24 Dec 2026, on a slow laptop): with an empty cache and the bag's cookie, both
// pages' largest paint is text in the page (its heading or a line), at about 0.9 s in both
// languages. The piece's photo in the bag is small, so it is not the largest.
for (const path of ["/bag", "/checkout"]) {
  test(`${path} shows its content in under 2.5 s on a throttled phone`, async ({
    browser,
    siteLocale,
  }) => {
    const bag = await fullBag(browser, siteLocale);
    // The phone's cache is empty: it has only the bag's cookie.
    const { context, page } = await phone(browser, bag);
    await page.goto(`/${siteLocale}${path}`, { waitUntil: "load" });
    const lcp = await largestPaint(page, "main");
    await context.close();
    expect(lcp.inPlace).toBe(true);
    expect(lcp.time).toBeLessThan(2500);
  });
}

test.describe("a first purchase", () => {
  let admin: Admin;
  let feesBefore: Fee[];

  test.beforeAll(async ({ playwright }) => {
    admin = await signIn(playwright);
    feesBefore = await feesOf(admin, ["eg-alx"]);
    await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
  });

  test.afterAll(async () => {
    await setFees(admin, feesBefore);
    await admin.api.dispose();
  });

  // SC-001: from a full bag to a placed order, on the throttled phone, typing at about four letters
  // a second as a person on a phone does: well under 3 minutes.
  test("goes from a full bag to a placed order in under 3 minutes on a throttled phone", async ({
    browser,
    siteLocale,
  }) => {
    test.setTimeout(240_000);
    const t = words[siteLocale];
    const bag = await fullBag(browser, siteLocale);
    const { context, page } = await phone(browser, bag);
    const field = (label: string) => page.getByRole("main").getByLabel(label, { exact: true });
    const type = (label: string, text: string) =>
      field(label).pressSequentially(text, { delay: 250 });

    const started = Date.now();
    await page.goto(`/${siteLocale}/bag`);
    await page.getByRole("link", { name: t.checkout, exact: true }).click();
    await type(t.name, "Mona Hassan");
    await type(t.mobile, "01012345678");
    await type(t.email, `mona+speed${siteLocale}${String(Date.now())}@example.com`);
    await field(t.governorate).selectOption({ label: t.alexandria });
    await type(t.city, "Smouha");
    await type(t.street, "Fawzy Moaz Street");
    await type(t.building, "12");
    // The shopper reads the total, with Alexandria's fee, before placing.
    const summary = () =>
      page
        .locator("aside dl > div")
        .evaluateAll((rows) =>
          rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
        );
    await expect.poll(summary, { timeout: 15_000 }).toContainEqual([...t.delivery]);
    await cashOnDelivery(page, siteLocale).check();
    await page.getByRole("button", { name: t.place, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible({
      timeout: 30_000,
    });
    const took = Date.now() - started;
    await context.close();
    test.info().annotations.push({ type: "took", description: `${String(took)} ms` });
    expect(took).toBeLessThan(180_000);
  });
});
