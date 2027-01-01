import { readdirSync } from "node:fs";
import type { Page } from "@playwright/test";
import { type Admin, type Fee, feesOf, setFees, signIn } from "./admin";
import { EVERY_PAGE, everyPage, type OpenPage } from "./every-page";
import { expect, seriousA11yIssues, test, settled } from "./fixtures";
import { BASE_URL } from "./site";

// Feature 006 T063 and T065, US6, FR-033, SC-009: every kind of public page, in both languages: no
// serious accessibility problem on a phone and a computer, and at the narrowest screen and with
// everything twice as large, nothing runs off the page's side and no words are cut. Its speed is in
// lcp.spec.ts. Sets Alexandria's fee, and puts it back.
test.describe.configure({ timeout: 120_000 });

test("the list has every page of the site", () => {
  const folders = readdirSync("src/app/[locale]", { recursive: true, encoding: "utf8" })
    .filter((file) => /(^|\/)page\.tsx$/.test(file))
    .map((file) => file.replace(/\/?page\.tsx$/, ""));
  expect(EVERY_PAGE.map(({ route }) => route).sort()).toEqual([...folders, "not-found"].sort());
});

/** How far the page runs off its side, and the words that are cut or off it. */
const cutAt = (page: Page) =>
  page.evaluate(() => {
    const cut: string[] = [];
    const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (words.nextNode()) {
      const node = words.currentNode;
      const text = (node.textContent ?? "").trim();
      const inside = node.parentElement as HTMLElement;
      if (
        text === "" ||
        !inside.checkVisibility({ opacityProperty: true, visibilityProperty: true })
      ) {
        continue;
      }
      const range = document.createRange();
      range.selectNodeContents(node);
      const box = range.getBoundingClientRect();
      if (box.width < 2 || box.height < 2) continue;
      for (let around: HTMLElement | null = inside; around; around = around.parentElement) {
        const style = getComputedStyle(around);
        const edge = around.getBoundingClientRect();
        // Words only read aloud, and rows that slide.
        if (edge.width <= 1 || /auto|scroll/.test(style.overflowX)) break;
        if (!/hidden|clip/.test(`${style.overflowX} ${style.overflowY}`)) continue;
        const past = Math.max(
          edge.left - box.left,
          box.right - edge.right,
          edge.top - box.top,
          box.bottom - edge.bottom,
        );
        if (past > 2) {
          cut.push(`${text.slice(0, 40)} (${String(Math.round(past))} px)`);
          break;
        }
      }
    }
    return {
      off: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      cut,
    };
  });

test.describe("each kind of page", () => {
  let admin: Admin;
  let feesBefore: Fee[];
  let pages: OpenPage[];

  test.beforeAll(async ({ browser, playwright, siteLocale }) => {
    test.setTimeout(180_000);
    admin = await signIn(playwright);
    feesBefore = await feesOf(admin, ["eg-alx"]);
    await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
    const api = await playwright.request.newContext();
    pages = await everyPage(browser, api, admin, siteLocale);
    await api.dispose();
  });

  test.afterAll(async () => {
    await setFees(admin, feesBefore);
    await admin.api.dispose();
  });

  for (const { route } of EVERY_PAGE) {
    test(`/${route}`, async ({ browser }) => {
      const { path, state } = pages.find((one) => one.route === route) as OpenPage;
      // With less motion, so every word stands where it stays: none still to slide or fade in.
      const context = await browser.newContext({
        baseURL: BASE_URL,
        storageState: state,
        reducedMotion: "reduce",
      });
      const page = await context.newPage();
      const answer = await page.goto(path);
      expect(answer?.status()).toBe(route === "not-found" ? 404 : 200);
      await expect(page.getByRole("heading", { level: 1 }).first()).toBeAttached();
      for (const width of [375, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await seriousA11yIssues(page), `at ${String(width)} px`).toEqual([]);
      }
      // The narrowest phone, or a computer's page made four times as large; then twice.
      for (const [width, height] of [
        [320, 640],
        [720, 450],
      ] as const) {
        await page.setViewportSize({ width, height });
        await settled(page);
        expect(await cutAt(page), `at ${String(width)} px`).toEqual({ off: 0, cut: [] });
      }
      // It opened the page it is about, not one it led to.
      expect(new URL(page.url()).pathname).toBe(new URL(path, BASE_URL).pathname);
      await context.close();
    });
  }
});
