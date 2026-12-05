import { expect, test } from "@playwright/test";
import { settlePage } from "./helpers";

// The design guard (FR-037, SC-013, contracts/ci.md): full-page screenshots of the approved
// homepage in both languages at phone, laptop and large-screen widths, compared on every pull
// request. Motion is off, so each slideshow sits on its first photo. References live in
// tests/e2e/__screenshots__ and are refreshed with the update-screenshots workflow.
test.use({ reducedMotion: "reduce" });

for (const locale of ["en", "ar"] as const) {
  for (const width of [390, 1440, 2560]) {
    test(`homepage ${locale} at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${locale}`);
      await settlePage(page);
      await expect(page).toHaveScreenshot(`home-${locale}-${width}.png`, { fullPage: true });
    });
  }
}
