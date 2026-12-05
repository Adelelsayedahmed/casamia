import { expect, test } from "@playwright/test";

// FR-004, SC-005 and the spec's edge case for slow or missing scripts.
test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("no slideshow, zoom or parallax runs, and every section is visible", async ({ page }) => {
    await page.goto("/en");
    await page.waitForTimeout(10_000);
    await expect(page.getByTestId("hero-counter")).toHaveText("01 / 04");
    await expect(page.getByTestId("sale-counter")).toHaveText("01 / 03");

    const running = await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === "running").length,
    );
    expect(running).toBe(0);

    // Scroll everything into view once, then check nothing is still faded out.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.evaluate(() => window.scrollTo(0, 0));
    const faded = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".up, .reveal, .fword, .hcap > *, .hero .slides"))
        .filter((el) => Number(getComputedStyle(el).opacity) < 0.5)
        .map((el) => el.className),
    );
    expect(faded).toEqual([]);

    const transforms = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLElement>(".plx-in, .sv-z, .sv-in"))
        .map((el) => el.style.transform)
        .filter(Boolean),
    );
    expect(transforms).toEqual([]);
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("all text shows and the first hero photo is visible", async ({ page }) => {
    await page.goto("/en");
    for (const name of ["Rooms", "Storage", "Textiles & Decor", "Picked for you", "The showroom"]) {
      await expect(page.getByRole("heading", { name, level: 2 })).toBeVisible();
    }
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const faded = await page.evaluate(() =>
      Array.from(document.querySelectorAll(".up, .reveal, .fword, .hcap > *, .hero .slides"))
        .filter((el) => Number(getComputedStyle(el).opacity) < 0.5)
        .map((el) => el.className),
    );
    expect(faded).toEqual([]);
    const firstPhoto = page.locator(".slides img").first();
    await expect(firstPhoto).toBeVisible();
    await expect(firstPhoto).toHaveCSS("opacity", "1");
  });
});
