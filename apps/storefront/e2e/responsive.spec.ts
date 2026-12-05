import { desktopFrom, expect, seriousA11yIssues, test, widths } from "./fixtures";

// T067, SC-002, SC-004: every width works in both languages, with no serious accessibility issue.
for (const width of widths) {
  for (const path of ["", "/coming-soon"]) {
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
