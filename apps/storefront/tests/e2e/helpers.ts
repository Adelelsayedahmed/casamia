import type { Page } from "@playwright/test";

/**
 * Scrolls through the page so every lazy photo loads, returns to the top, then waits for fonts
 * and every image. Used before screenshots so each slideshow sits on its first, loaded photo.
 */
export async function settlePage(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Only rendered images: lazy photos inside the closed booking drawer never load.
    const visible = Array.from(document.images).filter((img) => img.getClientRects().length > 0);
    const loaded = Promise.all(
      visible.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((r) => {
              img.addEventListener("load", r, { once: true });
              img.addEventListener("error", r, { once: true });
            }),
      ),
    );
    await Promise.race([loaded, new Promise((r) => setTimeout(r, 20_000))]);
  });
  // Let the header and the fade-in settle at the top of the page.
  await page.waitForTimeout(1200);
}
