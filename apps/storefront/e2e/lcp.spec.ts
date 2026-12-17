import { expect, test } from "./fixtures";

// T103, T065, SC-003, SC-006, research R17: on a mid-range phone over 4G (Lighthouse's mobile
// settings: 4x slower processor, 150 ms latency, 1.6 Mbit/s down), the homepage's hero photo and a
// product page's main photo are each the largest paint and show in under 2.5 s.
for (const { name, path, place } of [
  { name: "the hero photo", path: "", place: "[data-section='hero']" },
  { name: "a product's main photo", path: "/products/nile-sofa", place: "button.snap-start" },
]) {
  test(`${name} is the largest paint, under 2.5 s on a throttled phone`, async ({
    browser,
    siteLocale,
  }) => {
    // Ask for the page once before measuring, in another browser with its own cache, so the server
    // has started and made the page. That browser has an ordinary screen and gets the 640 px wide
    // photo (or smaller). The phone measured below has 3 dots per pixel and asks for the 1200 px one,
    // which the server makes during that visit, so the time includes making it: the slowest case, the
    // first such phone after a release. It is kept that strict on purpose.
    const warm = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await warm.goto(`/${siteLocale}${path}`, { waitUntil: "networkidle" });
    await warm.close();

    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

    await page.goto(`/${siteLocale}${path}`, { waitUntil: "load" });
    const lcp = await page.evaluate(
      (place) =>
        new Promise<{ time: number; inPlace: boolean; tag: string }>((resolve) => {
          new PerformanceObserver((list) => {
            const last = list.getEntries().at(-1) as PerformanceEntry & { element: Element | null };
            resolve({
              time: last.startTime,
              inPlace: last.element?.closest(place) != null,
              tag: last.element?.tagName ?? "",
            });
          }).observe({ type: "largest-contentful-paint", buffered: true });
        }),
      place,
    );
    await context.close();
    expect(lcp.tag).toBe("IMG");
    expect(lcp.inPlace).toBe(true);
    expect(lcp.time).toBeLessThan(2500);
  });
}
