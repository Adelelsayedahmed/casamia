import { expect, test } from "./fixtures";

// The header over the hero (Adel, 6 Dec 2026, option A: a soft shade): its white words stay
// readable on every hero photo. axe cannot check this (it compares a fixed header with the page's
// paper, not the photo behind it), so this test measures the real pixels: it hides the words, takes
// a screenshot and works out the contrast of white against what is behind each word. The 90th
// percentile of each photo must reach 4.5:1 (WCAG AA for small text).
const AA = 4.5;
const hideWords =
  "header * { color: transparent !important; border-color: transparent !important; }";

// The photos stay put (no slideshow timer, no zoom) while each one is measured.
test.use({ reducedMotion: "reduce" });

for (const width of [375, 1440]) {
  test(`the header's words are readable on every hero photo at ${String(width)} px`, async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width, height: width > 1000 ? 900 : 812 });
    await page.goto(`/${siteLocale}`);
    const header = page.locator("header");
    await expect(header).toHaveAttribute("data-solid", "false");
    const photos = page.locator("[data-section='hero'] img");
    const buttons = page.locator("[data-section='hero'] button[aria-current]");
    const count = await buttons.count();
    expect(count).toBeGreaterThan(1);
    // The buttons work once the page is hydrated; that is when the other photos lose `hidden`.
    await expect(photos.nth(1)).not.toHaveClass(/(^|\s)hidden(\s|$)/);

    for (let i = 0; i < count; i++) {
      await buttons.nth(i).click();
      await expect(photos.nth(i)).toHaveAttribute("aria-hidden", "false");
      await expect
        .poll(() =>
          photos.nth(i).evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
        )
        .toBe(true);
      // Wait for the photo's cross-fade to end.
      await expect
        .poll(() => photos.nth(i).evaluate((img) => getComputedStyle(img).opacity))
        .toBe("1");

      await page.addStyleTag({ content: hideWords });
      const boxes = await page.evaluate(() =>
        [...document.querySelectorAll("header a, header button")]
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => [r.x, r.y, r.width, r.height]),
      );
      expect(boxes.length).toBeGreaterThan(0);
      const png = (await page.screenshot({ animations: "disabled" })).toString("base64");
      await page.evaluate((css) => {
        for (const tag of document.querySelectorAll("style")) {
          if (tag.textContent === css) tag.remove();
        }
      }, hideWords);

      const p90 = await page.evaluate(
        async ({ png, boxes }) => {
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
          const lums: number[] = [];
          for (const [x, y, w, h] of boxes as [number, number, number, number][]) {
            const d = ctx.getImageData(
              Math.round(x),
              Math.round(y),
              Math.max(1, Math.round(w)),
              Math.max(1, Math.round(h)),
            ).data;
            for (let k = 0; k < d.length; k += 4) {
              lums.push(
                0.2126 * linear(d[k] as number) +
                  0.7152 * linear(d[k + 1] as number) +
                  0.0722 * linear(d[k + 2] as number),
              );
            }
          }
          lums.sort((a, b) => a - b);
          const light = lums[Math.floor(lums.length * 0.9)] as number;
          return 1.05 / (light + 0.05); // white (luminance 1) against the 90th-percentile pixel
        },
        { png, boxes },
      );
      expect(p90, `photo ${String(i + 1)}`).toBeGreaterThanOrEqual(AA);
    }
  });
}
