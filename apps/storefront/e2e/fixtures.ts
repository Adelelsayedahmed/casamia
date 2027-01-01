import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";

export type Locale = "en" | "ar";
export interface SiteOptions {
  /** The language a project tests (playwright.config.ts). */
  siteLocale: Locale;
}

export const test = base.extend<SiteOptions & { noErrors: undefined }>({
  siteLocale: ["en", { option: true }],
  // No page of the site may throw: a test fails when one does, whatever it looks at (feature 006 T077,
  // an error that only the browser's log showed). Medusa's own back office is not the site.
  noErrors: [
    async ({ browser }, use) => {
      const thrown: string[] = [];
      const open = browser.newContext.bind(browser);
      browser.newContext = async (options) => {
        const context = await open(options);
        context.on("weberror", (error) => {
          const { pathname } = new URL(error.page()?.url() ?? "http://localhost/");
          if (!pathname.startsWith("/app")) {
            thrown.push(`${pathname}: ${error.error().message}`);
          }
        });
        return context;
      };
      await use(undefined);
      browser.newContext = open;
      expect(thrown).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/**
 * The four widths of SC-002: phone, tablet, laptop, large screen; and before them the narrowest, a
 * small phone or a computer's page made four times as large (feature 006 T078, WCAG 1.4.10).
 */
export const widths = [320, 375, 768, 1440, 2560] as const;
/** Below this width the site shows the phone header (tokens: mobile ≤ 1000 px). */
export const desktopFrom = 1001;

export const other = (locale: Locale): Locale => (locale === "en" ? "ar" : "en");

/**
 * Checkout's "Cash on delivery". Since feature 004, "Pay online" comes first and is picked when the
 * shop takes payments online (as the e2e backend does), so a test placing a cash order picks this.
 */
export const cashOnDelivery = (page: Page, locale: Locale) =>
  page
    .getByRole("main")
    .getByRole("radio", { name: locale === "en" ? /^Cash on delivery/ : /^الدفع عند الاستلام/ });

/**
 * Every change of style already begun has run to its end. With "less motion" too: each then takes a
 * moment too short to see, but a page measured right after its width changed still has sizes of before.
 */
export const settled = (page: Page) =>
  page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((transition) => transition.finished),
    ),
  );

/**
 * Serious or critical accessibility problems axe finds on the page. The page stands still while axe
 * looks (the visitor's "less motion" setting), so it measures colours as they stay, not the top
 * bar's lines half-way through a fade. A fade that had already begun runs on to its end first: "less
 * motion" doesn't stop it. It also waits until nothing is still loading: a custom
 * size's price is drawn lighter on purpose while the next one is on its way (Adel, 20 Dec 2026,
 * option A, docs/decisions.md).
 */
export async function seriousA11yIssues(page: Page, within = "html") {
  await expect(page.locator("[aria-busy='true']")).toHaveCount(0);
  const moving = await page.evaluate(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  if (moving) await page.emulateMedia({ reducedMotion: "reduce" });
  await settled(page);
  const { violations } = await new AxeBuilder({ page }).include(within).analyze();
  if (moving) await page.emulateMedia({ reducedMotion: "no-preference" });
  return violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

/** The page passes axe and nothing runs off its side at every width; it is left at 1440 px. */
export async function fits(page: Page, what: string) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    expect(await seriousA11yIssues(page), `${what} at ${String(width)} px`).toEqual([]);
    // In the back office it is `main` that scrolls, not the page.
    const overflow = await page.evaluate(() => {
      const main = [...document.querySelectorAll("main")].filter(
        (part) => getComputedStyle(part).overflowX !== "visible",
      );
      return Math.max(
        ...[document.documentElement, ...main].map((part) => part.scrollWidth - part.clientWidth),
      );
    });
    expect(overflow, `${what} at ${String(width)} px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

/** A place on the page: x, y, width and height. */
export type Box = [number, number, number, number];

/**
 * The contrast of words over a photo, which axe cannot check: `png` is a screenshot (base64) with
 * the words hidden, and each ratio is the word's colour against the 90th-percentile pixel behind
 * it.
 */
export function contrastBehind(
  page: Page,
  png: string,
  words: { box: Box; text: [number, number, number] }[],
) {
  return page.evaluate(
    async ({ png, words }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${png}`;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d") as CanvasRenderingContext2D;
      ctx.drawImage(img, 0, 0);
      const linear = (v: number) => {
        const c = v / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (r: number, g: number, b: number) =>
        0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      return words.map(({ box: [x, y, w, h], text }) => {
        const d = ctx.getImageData(
          Math.round(x),
          Math.round(y),
          Math.max(1, Math.round(w)),
          Math.max(1, Math.round(h)),
        ).data;
        const lums: number[] = [];
        for (let k = 0; k < d.length; k += 4) {
          lums.push(luminance(d[k] as number, d[k + 1] as number, d[k + 2] as number));
        }
        lums.sort((a, b) => a - b);
        const light = lums[Math.floor(lums.length * 0.9)] as number;
        return (luminance(...text) + 0.05) / (light + 0.05);
      });
    },
    { png, words },
  );
}
