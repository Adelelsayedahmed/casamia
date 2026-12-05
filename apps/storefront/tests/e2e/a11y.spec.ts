import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import { settlePage } from "./helpers";

// SC-004: zero serious or critical accessibility issues.
test.use({ reducedMotion: "reduce" });

async function seriousIssues(page: Page) {
  const results = await new AxeBuilder({ page }).analyze();
  return results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      rule: v.id,
      impact: v.impact,
      count: v.nodes.length,
      examples: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
    }));
}

for (const locale of ["en", "ar"] as const) {
  test.describe(`accessibility (${locale})`, () => {
    test("homepage", async ({ page }) => {
      await page.goto(`/${locale}`);
      await settlePage(page);
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("homepage with the booking drawer open", async ({ page }) => {
      await page.goto(`/${locale}`);
      await page.locator(".st-t a.btn").click();
      await expect(page.locator("dialog.bk")).toBeVisible();
      await page.waitForTimeout(1000); // let the drawer finish sliding in
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("a coming-soon page", async ({ page }) => {
      await page.goto(`/${locale}/living`);
      expect(await seriousIssues(page)).toEqual([]);
    });

    test("the not-found page", async ({ page }) => {
      await page.goto(`/${locale}/nope`);
      expect(await seriousIssues(page)).toEqual([]);
    });
  });
}
