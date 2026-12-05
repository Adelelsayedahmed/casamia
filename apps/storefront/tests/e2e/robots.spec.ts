import { expect, test } from "@playwright/test";

// FR-034, contracts/routes.md: while ROBOTS_NOINDEX=true (the Playwright server sets it), every
// page asks search engines not to index it and robots.txt disallows everything.
test("staging tells search engines not to index any page", async ({ page, request }) => {
  for (const path of ["/en", "/ar", "/en/living", "/ar/storage", "/en/nope"]) {
    await page.goto(path);
    // Next.js adds its own "noindex" on 404 pages; every robots tag must say noindex.
    const tags = await page
      .locator('meta[name="robots"]')
      .evaluateAll((els) => els.map((e) => e.getAttribute("content") ?? ""));
    expect(tags.some((c) => /noindex,\s*nofollow/.test(c)), path).toBe(true);
    expect(tags.every((c) => c.includes("noindex")), path).toBe(true);
  }
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  const body = await robots.text();
  expect(body).toMatch(/User-Agent: \*/i);
  expect(body).toMatch(/Disallow: \/\s*$/m);
});
