import type { Page } from "@playwright/test";
import { expect, type Locale, seriousA11yIssues, test } from "./fixtures";

// T084, FR-019 to FR-023, SC-002, SC-003: custom sizes on the placeholder catalogue, priced by the
// real backend, in both languages (each test runs once per language). The Nuweiba mattress has the
// four standard sizes of contracts/pricing.md and the Sahel outdoor sofa its one sofa size.
const words = {
  en: {
    custom: "Custom size",
    length: "Length",
    width: "Width",
    depth: "Depth",
    height: "Height",
    price: (egp: string) => `EGP ${egp} VAT included`,
    cm: "cm",
    askUs: "Ask us on WhatsApp",
    ask: "Ask on WhatsApp",
    quoted: "We'll price this size for you",
    noPrice: "The price can't be shown right now.",
    again: "Try again",
    bag: "Add to bag",
    sofa: "Sahel outdoor sofa",
  },
  ar: {
    custom: "مقاس خاص",
    length: "الطول",
    width: "العرض",
    depth: "العمق",
    height: "الارتفاع",
    price: (egp: string) => `${egp} ج.م شامل ضريبة القيمة المضافة`,
    cm: "سم",
    askUs: "اسألنا على واتساب",
    ask: "اسأل على واتساب",
    quoted: "نسعّر لك هذا المقاس",
    noPrice: "لا يمكن عرض السعر الآن.",
    again: "حاول مرة أخرى",
    bag: "أضف إلى الحقيبة",
    sofa: "كنبة الساحل الخارجية",
  },
} as const;

const MATTRESS = "nuweiba-mattress";
const SOFA = "sahel-outdoor-sofa";

const price = (page: Page) => page.locator("main div[aria-live=polite][aria-busy]");
const slider = (page: Page, name: string) => page.getByRole("slider", { name });
const open = async (page: Page, locale: Locale, handle: string, query = "") => {
  await page.goto(`/${locale}/products/${handle}${query}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
};
const openCustom = async (page: Page, locale: Locale, handle: string) => {
  await open(page, locale, handle);
  await page
    .locator("label", { has: page.getByRole("radio", { name: words[locale].custom }) })
    .click();
};
/** Moves a slider to a size, as the browser does for a drag: several steps, then it rests. */
const set = async (page: Page, name: string, cm: number) => {
  await slider(page, name).fill(String(cm));
};

test("a mattress is priced for any size, kept in the address and in a shared link", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await page.setViewportSize({ width: 1440, height: 900 });
  await openCustom(page, siteLocale, MATTRESS);
  await expect(page.getByRole("slider")).toHaveCount(2);
  await set(page, t.width, 130);
  await set(page, t.length, 195);
  await expect(price(page)).toHaveText(t.price("17,500"));
  await expect(page.getByText(`130 × 195 ${t.cm}`, { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/[?&]l=195&w=130$/);

  // A shared link opens the same size at the same price.
  const link = page.url();
  await page.goto("about:blank");
  await page.goto(link);
  await expect(slider(page, t.width)).toHaveValue("130");
  await expect(slider(page, t.length)).toHaveValue("195");
  await expect(price(page)).toHaveText(t.price("17,500"));

  // Bigger than the biggest standard size.
  await set(page, t.width, 200);
  await set(page, t.length, 210);
  await expect(price(page)).toHaveText(t.price("28,000"));
});

test("a sofa is priced on its three sides", async ({ page, siteLocale }) => {
  const t = words[siteLocale];
  await page.setViewportSize({ width: 375, height: 812 });
  await openCustom(page, siteLocale, SOFA);
  await expect(page.getByRole("slider")).toHaveCount(3);
  await expect(price(page)).toHaveText(t.price("68,000")); // its one standard size
  await set(page, t.length, 242);
  await expect(price(page)).toHaveText(t.price("74,800"));
  await set(page, t.depth, 100);
  await set(page, t.height, 85);
  await expect(price(page)).toHaveText(t.price("83,658"));
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
  expect(await seriousA11yIssues(page)).toEqual([]);
});

test("the sliders work with the keyboard alone, the way the page reads", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await open(page, siteLocale, MATTRESS, "?l=200&w=160");
  const width = slider(page, t.width);
  await width.focus();
  const [more, less] =
    siteLocale === "en" ? ["ArrowRight", "ArrowLeft"] : ["ArrowLeft", "ArrowRight"];
  await page.keyboard.press(more);
  await expect(width).toHaveValue("161");
  await expect(width).toHaveAttribute("aria-valuetext", `161 ${t.cm}`);
  await page.keyboard.press(less);
  await page.keyboard.press(less);
  await expect(width).toHaveValue("159");
  await expect(price(page)).toHaveText(t.price("20,000"));
  // At the end of the slider the line offers WhatsApp, also with the keyboard.
  await page.keyboard.press("End");
  await expect(width).toHaveValue("300");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: t.askUs })).toBeFocused();
});

test("a size beyond the limits has no price, and WhatsApp in place of Add to bag", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  await open(page, siteLocale, MATTRESS, "?l=200&w=301");
  await expect(price(page)).toHaveText(t.quoted);
  await expect(page.getByRole("button", { name: t.bag })).toHaveCount(0);
  await expect(page.getByRole("link", { name: t.ask })).toHaveAttribute(
    "href",
    /^https:\/\/wa\.me\/\d+\?text=/,
  );
  expect(await seriousA11yIssues(page)).toEqual([]);

  await open(page, siteLocale, SOFA, "?l=340&w=100&h=85");
  const href = await page.getByRole("link", { name: t.ask }).getAttribute("href");
  const text = decodeURIComponent(href ?? "");
  expect(text).toContain(t.sofa);
  expect(text).toContain(`340 × 100 × 85 ${t.cm}`);
});

test("without an answer it says so, shows no price, and can try again", async ({
  page,
  siteLocale,
}) => {
  const t = words[siteLocale];
  // The connection drops: the browser cannot reach the site's price address.
  await page.route("**/api/custom-size-prices", (route) => route.abort());
  await open(page, siteLocale, MATTRESS, "?l=195&w=130");
  await expect(price(page)).toHaveText(`${t.noPrice} ${t.again}`);
  expect(await seriousA11yIssues(page)).toEqual([]);
  await page.unroute("**/api/custom-size-prices");
  await page.getByRole("button", { name: t.again }).click();
  await expect(price(page)).toHaveText(t.price("17,500"));
});

test("the price shows within 1 second of a slider stopping, on a phone over 4G (SC-003)", async ({
  browser,
  siteLocale,
}) => {
  const t = words[siteLocale];
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
  });
  const page = await context.newPage();
  await openCustom(page, siteLocale, SOFA);
  await expect(price(page)).toHaveAttribute("aria-busy", "false");
  // Lighthouse's mobile settings, as in lcp.spec.ts.
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  const took = await slider(page, t.length).evaluate(async (input: HTMLInputElement) => {
    const line = document.querySelector("main div[aria-live=polite][aria-busy]") as Element;
    const times: number[] = [];
    for (const stop of [260, 190, 300]) {
      // A drag: the browser sends a change for every few centimetres, then the finger stops.
      const from = Number(input.value);
      for (let step = 1; step <= 20; step++) {
        const cm = Math.round(from + ((stop - from) * step) / 20);
        // Through the browser's own setter, so the page sees it as a drag's change.
        Reflect.set(HTMLInputElement.prototype, "value", String(cm), input);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      const stopped = performance.now();
      while (line.getAttribute("aria-busy") === "true") {
        await new Promise((resolve) => requestAnimationFrame(resolve));
      }
      times.push(performance.now() - stopped);
    }
    return times;
  });
  console.log(`[${siteLocale}] price after ${took.map((ms) => ms.toFixed(0)).join(", ")} ms`);
  expect(Math.max(...took)).toBeLessThan(1000);
  await expect(price(page)).toHaveText(t.price("92,727")); // 68,000 × 300 ÷ 220
  await context.close();
});
