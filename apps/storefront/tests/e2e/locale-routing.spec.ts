import { expect, test } from "@playwright/test";

// FR-014, FR-018, FR-019, research.md R3 "Verify".
test.describe("language routing", () => {
  test("the root follows the browser's language and sets no cookie", async ({ request }) => {
    for (const [lang, target] of [
      ["ar", "/ar"],
      ["ar-EG,ar;q=0.9,en;q=0.5", "/ar"],
      ["en-US,en;q=0.9", "/en"],
      ["fr-FR", "/en"],
    ] as const) {
      const res = await request.get("/", {
        headers: { "accept-language": lang },
        maxRedirects: 0,
      });
      expect(res.status(), lang).toBe(307);
      expect(new URL(res.headers().location ?? "", "http://x").pathname, lang).toBe(target);
      expect(res.headers()["set-cookie"] ?? "", lang).not.toContain("NEXT_LOCALE");
    }
  });

  test("no choice is remembered between visits", async ({ browser }) => {
    const arabic = await browser.newContext({ locale: "ar-EG" });
    const page = await arabic.newPage();
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
    await page.getByRole("link", { name: "English" }).first().click();
    await expect(page).toHaveURL(/\/en$/);
    expect((await arabic.cookies()).map((c) => c.name)).not.toContain("NEXT_LOCALE");
    await page.goto("/");
    await expect(page).toHaveURL(/\/ar$/);
    await arabic.close();

    const english = await browser.newContext({ locale: "en-US" });
    const p2 = await english.newPage();
    await p2.goto("/ar");
    await p2.goto("/");
    await expect(p2).toHaveURL(/\/en$/);
    await english.close();
  });

  test("an unsupported language shows the not-found page in the browser's language", async ({
    browser,
  }) => {
    for (const [locale, heading] of [
      ["en-US", "Page not found"],
      ["ar-EG", "الصفحة غير موجودة"],
    ] as const) {
      const context = await browser.newContext({ locale });
      const page = await context.newPage();
      const res = await page.goto("/fr");
      expect(res?.status()).toBe(404);
      const main = page.locator("main");
      await expect(main.getByRole("heading", { name: heading })).toBeVisible();
      await expect(main.locator('a[href="/en"]')).toHaveCount(1);
      await expect(main.locator('a[href="/ar"]')).toHaveCount(1);
      await context.close();
    }
  });

  test("the language switch keeps the visitor on the same page", async ({ page }) => {
    await page.goto("/en/living");
    await page.locator("header.hd").getByRole("link", { name: "العربية" }).click();
    await expect(page).toHaveURL(/\/ar\/living$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await page.locator("header.hd").getByRole("link", { name: "English" }).click();
    await expect(page).toHaveURL(/\/en\/living$/);
    await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  });

  for (const [path, lang, dir] of [
    ["/en", "en", "ltr"],
    ["/ar", "ar", "rtl"],
    ["/en/storage", "en", "ltr"],
    ["/ar/storage", "ar", "rtl"],
  ] as const) {
    test(`${path} declares its language and its other-language version`, async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", dir);
      const rest = path.slice(3);
      const href = (code: string) =>
        page.locator(`link[rel="alternate"][hreflang="${code}"]`).getAttribute("href");
      expect(new URL((await href("en")) ?? "").pathname).toBe(`/en${rest}`);
      expect(new URL((await href("ar")) ?? "").pathname).toBe(`/ar${rest}`);
      expect(new URL((await href("x-default")) ?? "").pathname).toBe(`/en${rest}`);
    });
  }
});
