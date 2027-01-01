import { readFile } from "node:fs/promises";
import { type Browser, type BrowserContextOptions, type Page } from "@playwright/test";
import {
  type Admin,
  type Fee,
  feesOf,
  nileSofa,
  openPanel,
  setFees,
  setting,
  signIn,
} from "./admin";
import { ownAddress, shopper } from "./account";
import { everyPage, type OpenPage } from "./every-page";
import { cashOnDelivery, expect, type Locale, test } from "./fixtures";
import { oneEmailAbout } from "./mailpit";
import { askFor, placeSofa } from "./orders";
import { confirmRefund, intentionOf, restoreStandIn, setStandIn, standInUrl } from "./paymob";
import { startStorefront, type Storefront } from "./storefront";

// T103, T065, SC-003, SC-006, research R17: on a mid-range phone over 4G (Lighthouse's mobile
// settings: 4x slower processor, 150 ms latency, 1.6 Mbit/s down), the homepage's hero photo and a
// product page's main photo are each the largest paint and show in under 2.5 s.
// Feature 003 (T146): the bag and checkout show their content in under 2.5 s on that phone
// (SC-011), and a first purchase from a full bag takes under 3 minutes (SC-001).
// Feature 004 (T112), on the Paymob stand-in: from "Place order and pay" to the paid order in under
// 2 minutes on that phone (its SC-001); the team asks for a payment in under 1 minute, and its
// email arrives within 2 (SC-005); a refund shows on the order within 5 minutes of Paymob
// confirming it (SC-007).
// Feature 005 (T125): the homepage is as fast with a first slide the Owner uploaded in the back office.
// Feature 006 (T064): so is every kind of public page (every-page.ts), with the cookie notice showing
// and with measuring allowed.

/** A mid-range phone over 4G, as Lighthouse's mobile settings, with an address of its own. */
async function phone(browser: Browser, storageState?: BrowserContextOptions["storageState"]) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    // Its own screen too. Left out, it is the project's, a computer's 1920 px, and the browser then
    // fetches the 3840 px copy of each photo beside the right one, as no phone does.
    screen: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    extraHTTPHeaders: ownAddress(),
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

/** The page's largest paint: when, which element (a photo's address), and whether in `place`. */
const largestPaint = (page: Page, place: string) =>
  page.evaluate(
    (place) =>
      new Promise<{ time: number; inPlace: boolean; tag: string; src: string }>((resolve) => {
        new PerformanceObserver((list) => {
          const last = list.getEntries().at(-1) as PerformanceEntry & { element: Element | null };
          resolve({
            time: last.startTime,
            inPlace: last.element?.closest(place) != null,
            tag: last.element?.tagName ?? "",
            src: (last.element as HTMLImageElement | null)?.currentSrc ?? "",
          });
        }).observe({ type: "largest-contentful-paint", buffered: true });
      }),
    place,
  );

/** The page's largest paint is a photo inside `place`, in under 2.5 s on that phone. */
async function paintsInTime(browser: Browser, url: string, place: string, src = /./) {
  // Ask for the page once before measuring, in another browser with its own cache, so the server
  // has started and made the page. That browser has an ordinary screen and gets the 640 px wide
  // photo (or smaller). The phone measured below has 3 dots per pixel and asks for the 1200 px one,
  // which the server makes during that visit, so the time includes making it: the slowest case, the
  // first such phone after a release. It is kept that strict on purpose.
  const warm = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await warm.goto(url, { waitUntil: "networkidle" });
  await warm.close();

  const { context, page } = await phone(browser);
  await page.goto(url, { waitUntil: "load" });
  const lcp = await largestPaint(page, place);
  await context.close();
  expect(lcp.tag).toBe("IMG");
  expect(lcp.inPlace).toBe(true);
  expect(lcp.src).toMatch(src);
  expect(lcp.time).toBeLessThan(2500);
}

for (const { name, path, place, src } of [
  // Saved lighter than the other photos (lib/photos.ts).
  { name: "the hero photo", path: "", place: "[data-section='hero']", src: /&q=65$/ },
  {
    name: "a product's main photo",
    path: "/products/nile-sofa",
    place: "button.snap-start",
    src: /&q=75$/,
  },
]) {
  test(`${name} is the largest paint, under 2.5 s on a throttled phone`, async ({
    browser,
    siteLocale,
  }) => {
    await paintsInTime(browser, `/${siteLocale}${path}`, place, src);
  });
}

test("a first slide uploaded in the back office is the largest paint, under 2.5 s as well", async ({
  browser,
  playwright,
  siteLocale,
}) => {
  test.setTimeout(120_000);
  const admin = await signIn(playwright);
  const HERO = "/admin/site-content/hero";
  const hero = async () => {
    const answer = await admin.api.get("/admin/site-content", admin.owner);
    const { parts } = (await answer.json()) as {
      parts: { part: string; value: { slides: { image: object }[] }; version: number }[];
    };
    return parts.find(({ part }) => part === "hero") as (typeof parts)[number];
  };
  const save = async (value: object) => {
    const { version } = await hero();
    const saved = await admin.api.post(HERO, { ...admin.owner, data: { value, version } });
    expect(saved.status()).toBe(200);
  };
  const { value: before } = await hero();
  // The photo as the content page sends it, under a name of its own: the one the homepage started with,
  // so that all that differs is where it comes from. One with more detail is a bigger file at the same
  // size, and slower wherever it is kept.
  const uploaded = await admin.api.post("/admin/uploads", {
    ...admin.owner,
    multipart: {
      files: {
        name: "homepage-hero-speed.jpg",
        mimeType: "image/jpeg",
        buffer: await readFile("public/img/v5-living.jpg"),
      },
    },
  });
  expect(uploaded.status()).toBe(200);
  const { files } = (await uploaded.json()) as { files: { id: string; url: string }[] };
  const [file] = files as [{ id: string; url: string }];
  try {
    const [first, ...others] = before.slides as [{ image: object }, ...{ image: object }[]];
    const slide = { ...first, image: { ...first.image, src: file.url } };
    await save({ ...before, slides: [slide, ...others] });
    const site = await startStorefront(3209, setting("MEDUSA_BACKEND_URL"));
    try {
      const url = `${site.url}/${siteLocale}`;
      await paintsInTime(browser, url, "[data-section='hero']", /homepage-hero-speed/);
    } finally {
      site.process.kill();
    }
  } finally {
    await save(before);
    await admin.api.delete(`/admin/uploads/${file.id}`, admin.owner);
    await admin.api.dispose();
  }
});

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
    placePay: "Place order and pay",
    paidInFull: "Your order is paid in full.",
    asked: (n: string) => `A payment to start your order ${n}`,
    pay: "Pay EGP 69,500",
    paid: "Thank you, Mona",
    onWay: "On its way",
    refunded: "Refunded EGP 5,000",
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
    placePay: "تأكيد الطلب والدفع",
    paidInFull: "طلبك مدفوع بالكامل.",
    asked: (n: string) => `دفعة لبدء تنفيذ طلبك ${n}`,
    pay: "ادفع 69,500 ج.م",
    paid: "شكرًا، Mona",
    onWay: "في الطريق إليك",
    refunded: "تم استرداده 5,000 ج.م",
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

// Feature 006 (T064, SC-009): every kind of public page on that phone, on a shop that measures. First
// with the cookie notice showing, as it does on all but a person's own pages: drawn by the script, its
// words were the largest paint of the bag and checkout, at 2.6 to 3.2 s (1 Jan 2027); drawn with the
// page, they come with the rest. Then with both said yes to, as Google's script is then fetched on
// every page.
test.describe("every kind of page's largest paint is under 2.5 s on a throttled phone", () => {
  test.describe.configure({ timeout: 300_000 });
  let site: Storefront;
  let pages: OpenPage[];

  test.beforeAll(async ({ browser, playwright, siteLocale }) => {
    test.setTimeout(180_000);
    site = await startStorefront(3212, setting("MEDUSA_BACKEND_URL"), {
      GA_MEASUREMENT_ID: "G-TEST12345",
      META_PIXEL_ID: "1234567890123456",
    });
    const api = await playwright.request.newContext();
    pages = await everyPage(browser, api, admin, siteLocale);
    await api.dispose();
  });
  test.afterAll(() => {
    site.process.kill();
  });

  /** How long each page took, in ms; the page is looked at by `look` once it has loaded. */
  const times = async (
    browser: Browser,
    cookies: OpenPage["state"]["cookies"],
    look: (page: Page, route: string) => Promise<void>,
  ) => {
    const took: Record<string, number> = {};
    for (const { route, path, state } of pages) {
      const url = site.url + path;
      const warm = await browser.newContext({ storageState: state });
      await warm.request.get(url);
      await warm.close();
      const visitor = { ...state, cookies: [...state.cookies, ...cookies] };
      const { context, page } = await phone(browser, visitor);
      // Nothing of a test reaches Google or Meta.
      await context.route(/\.(google|googletagmanager|google-analytics|facebook)\.com\//, (route) =>
        route.fulfill({ contentType: "text/javascript", body: "" }),
      );
      await page.goto(url, { waitUntil: "load" });
      await look(page, route);
      // A page is quick without its photo.
      const missing = await page
        .locator("img")
        .evaluateAll((photos) =>
          (photos as HTMLImageElement[])
            .filter(({ complete, naturalWidth }) => complete && naturalWidth === 0)
            .map(({ currentSrc }) => currentSrc),
        );
      expect(missing, route).toEqual([]);
      took[`/${route}`] = Math.round((await largestPaint(page, "main")).time);
      await context.close();
    }
    test.info().annotations.push({ type: "ms", description: JSON.stringify(took) });
    return took;
  };
  const slow = (took: Record<string, number>) =>
    Object.entries(took).filter(([, time]) => time >= 2500);

  test("with the cookie notice showing", async ({ browser }) => {
    const took = await times(browser, [], async (page, route) => {
      const shows = !/^(account|orders|pay|newsletter|not-found)\b/.test(route);
      const notice = page.locator("section.needs-script");
      if (shows) await expect(notice, route).toBeVisible();
      else await expect(notice, route).toHaveCount(0);
    });
    expect(slow(took)).toEqual([]);
  });

  test("with measuring allowed", async ({ browser }) => {
    const day = new Date().toISOString().slice(0, 10);
    const yes = {
      name: "casamia_consent",
      value: `1.11.${day}`,
      domain: "localhost",
      path: "/",
      expires: -1,
      httpOnly: false,
      secure: false,
      sameSite: "Lax" as const,
    };
    const took = await times(browser, [yes], async (page) => {
      await expect(page.locator("section.needs-script")).toHaveCount(0);
    });
    expect(slow(took)).toEqual([]);
  });
});

/**
 * Checkout filled in on a phone, `delay` ms between letters, to Alexandria: until the summary shows
 * its fee, as a shopper reads the total before placing.
 */
async function fillCheckout(page: Page, locale: Locale, delay: number) {
  const t = words[locale];
  const field = (label: string) => page.getByRole("main").getByLabel(label, { exact: true });
  const type = (label: string, text: string) => field(label).pressSequentially(text, { delay });
  await type(t.name, "Mona Hassan");
  await type(t.mobile, "01012345678");
  await type(t.email, `mona+speed${locale}${String(Date.now())}@example.com`);
  await field(t.governorate).selectOption({ label: t.alexandria });
  await type(t.city, "Smouha");
  await type(t.street, "Fawzy Moaz Street");
  await type(t.building, "12");
  const summary = () =>
    page
      .locator("aside dl > div")
      .evaluateAll((rows) =>
        rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
      );
  await expect.poll(summary, { timeout: 15_000 }).toContainEqual([...t.delivery]);
}

/** How long it took since `started`, written on the test and under `most` ms. */
function tookUnder(started: number, most: number) {
  const took = Date.now() - started;
  test.info().annotations.push({ type: "took", description: `${String(took)} ms` });
  expect(took).toBeLessThan(most);
}

test.describe("a first purchase", () => {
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
    const started = Date.now();
    await page.goto(`/${siteLocale}/bag`);
    await page.getByRole("link", { name: t.checkout, exact: true }).click();
    await fillCheckout(page, siteLocale, 250);
    await cashOnDelivery(page, siteLocale).check();
    await page.getByRole("button", { name: t.place, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible({
      timeout: 30_000,
    });
    tookUnder(started, 180_000);
    await context.close();
  });

  // Feature 004's SC-001: on the same phone, Paymob's page (the stand-in's) included. The time to
  // type a card there is not: the stand-in asks for none.
  test('goes from "Place order and pay" to the paid order in under 2 minutes on a throttled phone', async ({
    browser,
    siteLocale,
  }) => {
    test.setTimeout(240_000);
    const t = words[siteLocale];
    const bag = await fullBag(browser, siteLocale);
    const { context, page } = await phone(browser, bag);
    await page.goto(`/${siteLocale}/checkout`);
    await fillCheckout(page, siteLocale, 0);
    const started = Date.now();
    await page.getByRole("button", { name: t.placePay, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`), {
      timeout: 30_000,
    });
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible({
      timeout: 60_000,
    });
    await expect(page.getByText(t.paidInFull)).toBeVisible();
    tookUnder(started, 120_000);
    await context.close();
  });
});

test.describe("the team's side of a payment", () => {
  // SC-005: from opening the order (signing in to the admin included) to the request made, with the
  // amount changed, typed as a person does; then its email.
  test("asks for a payment in under 1 minute, and its email arrives within 2", async ({
    browser,
    request,
    siteLocale,
  }) => {
    test.setTimeout(240_000);
    const t = words[siteLocale];
    const { context, page } = await shopper(browser);
    const { variant } = await nileSofa(admin);
    const order = await placeSofa(page, admin, variant, siteLocale, "speedask");
    const started = Date.now();
    const { office, team } = await openPanel(browser, order.id);
    await team.getByRole("button", { name: "Request payment" }).click();
    const form = team.getByRole("dialog");
    await form.getByLabel("Amount (EGP)").clear();
    await form.getByLabel("Amount (EGP)").pressSequentially("20000", { delay: 250 });
    await form.getByRole("button", { name: "Send request" }).click();
    await expect(team.getByText("Waiting for EGP 20,000")).toBeVisible();
    tookUnder(started, 60_000);
    // Fails when it takes more than 2 minutes.
    await oneEmailAbout(request, t.asked(order.number), {
      since: new Date(started),
      to: order.email,
      timeout: 120_000,
    });
    await office.close();
    await context.close();
  });

  // SC-007: a refund Paymob is still working on, then its notice that the money went back.
  test("a refund shows on the order within 5 minutes of Paymob confirming it", async ({
    browser,
    request,
    siteLocale,
  }) => {
    test.setTimeout(400_000);
    const t = words[siteLocale];
    const { context, page } = await shopper(browser);
    const { variant } = await nileSofa(admin);
    const order = await placeSofa(page, admin, variant, siteLocale, "speedrefund");
    await page.goto(await askFor(admin, order, 69_500));
    await page.getByRole("button", { name: t.pay, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
    const paymob = page.url();
    await page.getByRole("button", { name: "Pay", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: t.paid })).toBeVisible({
      timeout: 30_000,
    });

    const panel = await admin.api.get(`/admin/orders/${order.id}/casamia`, admin.owner);
    const { payments } = ((await panel.json()) as { money: { payments: { paymentId: string }[] } })
      .money;
    await setStandIn(request, { refunds: "wait" });
    try {
      const refund = await admin.api.post(`/admin/orders/${order.id}/refunds`, {
        ...admin.owner,
        data: {
          way: "paymob",
          paymentId: payments[0]?.paymentId,
          amount: 5_000,
          seen: { goneBack: 0, owedBack: 0 },
        },
      });
      expect(refund.status()).toBe(201);
    } finally {
      await restoreStandIn(request);
    }
    await page.goto(order.path);
    await expect(page.getByText(t.onWay)).toBeVisible();
    await expect(page.getByText(t.refunded)).toHaveCount(0);

    const waiting = (await intentionOf(request, paymob)).transactions.find((tx) => tx.pending);
    const started = Date.now();
    await confirmRefund(request, waiting?.id as number);
    await expect(async () => {
      await page.reload();
      await expect(page.getByText(t.refunded)).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 300_000 });
    tookUnder(started, 300_000);
    await context.close();
  });
});
