import { desktopFrom, expect, seriousA11yIssues, test, widths } from "./fixtures";

// T067, SC-002, SC-004: every width works in both languages, with no serious accessibility issue.
// Feature 003 (T144, SC-010) adds the pages a new visitor reaches: the empty bag, signing in and
// an unsubscribe link that was cut. The pages that need a bag, an order or an account are checked
// at every width by their own tests (bag, checkout, order-page, coupons, account, wishlist,
// newsletter, order-reviews), with long texts in checkout.spec.ts. Feature 004 (T111) the same way:
// checkout with "Pay online", the paying page and the paid order in pay-online.spec.ts, the pay page
// in pay-request.spec.ts, recorded payments in order-payments.spec.ts and refunds in
// refunds.spec.ts; here, a pay link that was cut. Feature 005 (T124) the same way: an order in
// production in stages.spec.ts, with its delivery day and courier in deliveries.spec.ts, the booking
// drawer's every state in consultations.spec.ts, "Ask to return" and an order's returns in
// returns.spec.ts, the homepage without its optional parts in homepage-content.spec.ts; the
// workshop's list, its order and a move, and the Deliveries page, at 390 px in stages.spec.ts and
// deliveries.spec.ts. Here, a return's link that was cut.
for (const width of widths) {
  for (const path of [
    "",
    "/coming-soon",
    "/products/nile-sofa",
    "/products/sahel-outdoor-sofa?l=242&w=100&h=85",
    "/search?q=oak",
    "/search",
    "/looks",
    "/bag",
    "/account/sign-in",
    "/newsletter/unsubscribe?e=mona%40example.com",
    "/pay/payreq_cut/x",
    "/orders/order_cut/x/return",
  ]) {
    test(`${path || "/"} at ${String(width)} px`, async ({ page, siteLocale }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${siteLocale}${path}`);
      const scroll = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      );
      expect(scroll).toBeLessThanOrEqual(0);
      await expect(page.getByRole("banner")).toBeVisible();
      await expect(page.getByRole("contentinfo")).toBeVisible();
      const menu = page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" });
      if (width < desktopFrom) await expect(menu).toBeVisible();
      else await expect(menu).toBeHidden();
      expect(await seriousA11yIssues(page)).toEqual([]);
    });
  }
}

test("the phone menu has no serious accessibility issue", async ({ page, siteLocale }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/${siteLocale}`);
  await page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  expect(await seriousA11yIssues(page)).toEqual([]);
});

// The payment badges in the footer's bottom row are boxes of one size on one line, whatever logo a
// badge holds: none sits higher than another (on phones too, Adel, 15 Dec 2026, option 2A).
for (const width of widths) {
  test(`the payment badges line up at ${String(width)} px`, async ({ page, siteLocale }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${siteLocale}`);
    const list = page
      .getByRole("contentinfo")
      .getByRole("list", { name: siteLocale === "en" ? /^We accept / : /^نقبل / });
    const badges = await list.evaluate((ul) =>
      [...ul.children].map((li) => {
        const box = (li.firstElementChild as Element).getBoundingClientRect();
        return { top: box.top, height: box.height };
      }),
    );
    expect(badges.length).toBeGreaterThan(1);
    const [first] = badges;
    for (const badge of badges) expect(badge).toEqual(first);
  });
}

// The footer on laptops (Adel, 11 Dec 2026, option B): below 1440 px the newsletter sits on top
// and the link columns in rows of 4; from 1440 px it sits beside them, on the reading side, at
// most 7 columns to a row. Either way each column keeps room for its words.
const wideFrom = 1440;
for (const width of [desktopFrom, 1280, 1366, wideFrom - 1, wideFrom]) {
  test(`the footer's link columns keep room for their words at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`/${siteLocale}`);
    const boxes = await page
      .locator("footer > div")
      .first()
      .evaluate((grid) =>
        [...grid.children].map((child) => {
          const box = child.getBoundingClientRect();
          return {
            left: box.left,
            top: box.top,
            bottom: box.bottom,
            width: box.width,
            overflows: child.scrollWidth > child.clientWidth,
          };
        }),
      );
    const [newsletter, ...columns] = boxes;
    if (newsletter === undefined) throw new Error("The footer has no newsletter");
    expect(columns.length).toBeGreaterThan(0);
    for (const column of columns) {
      expect(column.width).toBeGreaterThanOrEqual(90);
      expect(column.overflows).toBe(false);
    }
    const firstRow = Math.min(...columns.map((column) => column.top));
    const inFirstRow = columns.filter((column) => column.top === firstRow).length;
    if (width < wideFrom) {
      expect(newsletter.bottom).toBeLessThanOrEqual(firstRow);
      expect(inFirstRow).toBeLessThanOrEqual(4);
    } else {
      expect(newsletter.top).toBe(firstRow);
      expect(inFirstRow).toBeLessThanOrEqual(7);
      for (const column of columns) {
        if (siteLocale === "en") expect(newsletter.left).toBeLessThan(column.left);
        else expect(newsletter.left).toBeGreaterThan(column.left);
      }
    }
  });
}
