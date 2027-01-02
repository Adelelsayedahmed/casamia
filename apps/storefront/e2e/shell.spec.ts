import { expect, other, seriousA11yIssues, test } from "./fixtures";

// T066, contracts/routes.md, FR-012 to FR-014, FR-026.
test.describe("addresses and languages", () => {
  test("the root address goes to the browser's language, or the saved one", async ({
    request,
    siteLocale,
  }) => {
    const accept = siteLocale === "ar" ? "ar-EG,ar;q=0.9" : "fr-FR";
    const byBrowser = await request.get("/", {
      headers: { "accept-language": accept },
      maxRedirects: 0,
    });
    expect(byBrowser.status()).toBe(307);
    expect(new URL(byBrowser.headers().location ?? "", "http://x").pathname).toBe(`/${siteLocale}`);
    const saved = await request.get("/", {
      headers: { "accept-language": "ar", cookie: `NEXT_LOCALE=${siteLocale}` },
      maxRedirects: 0,
    });
    expect(new URL(saved.headers().location ?? "", "http://x").pathname).toBe(`/${siteLocale}`);
  });

  test("an address without a language keeps its path and query", async ({
    request,
    siteLocale,
  }) => {
    const response = await request.get("/showroom?ref=ig", {
      headers: { cookie: `NEXT_LOCALE=${siteLocale}` },
      maxRedirects: 0,
    });
    expect(response.headers().location).toMatch(new RegExp(`/${siteLocale}/showroom\\?ref=ig$`));
  });

  test("the language switch opens the same page in the other language and remembers it", async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${siteLocale}/coming-soon`);
    await expect(page.locator("html")).toHaveAttribute("lang", siteLocale);
    await page
      .getByRole("banner")
      .getByRole("link", {
        name: siteLocale === "en" ? "اقرأ الموقع بالعربية" : "Read the site in English",
      })
      .click();
    await expect(page).toHaveURL(new RegExp(`/${other(siteLocale)}/coming-soon$`));
    await expect(page.locator("html")).toHaveAttribute("lang", other(siteLocale));
    await expect(page.locator("html")).toHaveAttribute(
      "dir",
      other(siteLocale) === "ar" ? "rtl" : "ltr",
    );
    const cookie = (await page.context().cookies()).find((c) => c.name === "NEXT_LOCALE");
    expect(cookie?.value).toBe(other(siteLocale));
  });

  test("an unsupported language shows the English 404 without a redirect", async ({ page }) => {
    for (const path of ["/fr/x", "/en-gb/x"]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(404);
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    }
  });

  test("a 404 is drawn on the server, in its language, before any script runs", async ({
    request,
    siteLocale,
  }) => {
    // Crawlers, screen readers and visitors without JavaScript get the page as the server sends it.
    const cases = [
      { path: `/${siteLocale}/unknown`, locale: siteLocale },
      { path: "/fr/x", locale: "en" },
      { path: "/unknown.txt", locale: "en" },
      { path: "/api", locale: "en" },
    ] as const;
    for (const { path, locale } of cases) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      const html = await response.text();
      expect(html, path).toContain(
        `<html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}"`,
      );
      expect(html, path).toMatch(
        new RegExp(`<h1[^>]*>${locale === "en" ? "Page not found" : "الصفحة غير موجودة"}</h1>`),
      );
      expect(html, path).toContain("<header");
      expect(html, path).toContain("<footer");
      expect(html, path).toContain('<meta name="robots" content="noindex"');
    }
  });

  test("an unknown page shows the branded 404 in its language", async ({ page, siteLocale }) => {
    const response = await page.goto(`/${siteLocale}/unknown`);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      siteLocale === "en" ? "Page not found" : "الصفحة غير موجودة",
    );
    await expect(page.locator("html")).toHaveAttribute("lang", siteLocale);
    await expect(page.getByRole("banner")).toBeVisible();
    await expect(page.getByRole("contentinfo")).toBeVisible();
  });

  test("the browser tab and a phone's home screen get the C icon", async ({
    page,
    request,
    siteLocale,
  }) => {
    await page.goto(`/${siteLocale}`);
    const tab = await page.locator('head link[rel="icon"]').getAttribute("href");
    const home = await page.locator('head link[rel="apple-touch-icon"]').getAttribute("href");
    for (const [href, type] of [
      [tab, "image/x-icon"],
      [home, "image/png"],
      ["/favicon.ico", "image/x-icon"], // asked for by browsers that ignore the link
    ] as const) {
      const icon = await request.get(href ?? "");
      expect(icon.status()).toBe(200);
      expect(icon.headers()["content-type"]).toBe(type);
    }
  });

  // contracts/routes.md, "Every response" (T181): pages, 404s and files alike.
  test("every response carries the security headers", async ({ request, siteLocale }) => {
    for (const path of [`/${siteLocale}`, `/${siteLocale}/unknown`, "/fr/x", "/favicon.ico"]) {
      const response = await request.get(path);
      expect(response.headers()).toMatchObject({
        "strict-transport-security": "max-age=31536000",
        "x-content-type-options": "nosniff",
        "referrer-policy": "strict-origin-when-cross-origin",
        "x-frame-options": "SAMEORIGIN",
        "permissions-policy": "camera=(), microphone=(), geolocation=()",
      });
    }
  });

  // T190, FR-054: this server runs as staging does (SITE_INDEXABLE=false, playwright.config.ts).
  test("tells search engines to stay away: robots.txt, header and meta tag", async ({
    request,
    siteLocale,
  }) => {
    const robots = await request.get("/robots.txt");
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toMatch(/^User-Agent: \*\nDisallow: \/\n/);
    for (const path of [`/${siteLocale}`, `/${siteLocale}/coming-soon`]) {
      const response = await request.get(path);
      expect(response.headers()["x-robots-tag"], path).toBe("noindex, nofollow");
      expect(await response.text(), path).toContain(
        '<meta name="robots" content="noindex, nofollow"',
      );
    }
  });

  test("pages not built yet show the coming-soon page", async ({ page, siteLocale }) => {
    const response = await page.goto(`/${siteLocale}/coming-soon`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      siteLocale === "en" ? "Coming soon" : "قريبًا",
    );
  });
});

test.describe("header", () => {
  for (const width of [1440, 2560]) {
    test(`the shop words sit on one line with room for 8 groups at ${String(width)} px`, async ({
      page,
      siteLocale,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/${siteLocale}`);
      const nav = page.getByRole("navigation", {
        name: siteLocale === "en" ? "Main" : "القائمة الرئيسية",
      });
      const words = nav.locator(":scope > ul > li");
      const boxes = await words.evaluateAll((items) =>
        items.map((li) => li.getBoundingClientRect()),
      );
      expect(boxes.length).toBe(8);
      expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
      // Today: 5 groups and 3 links. Three more groups of the widest word's size must still fit.
      const used = Math.max(...boxes.map((b) => b.right)) - Math.min(...boxes.map((b) => b.left));
      const widest = Math.max(...boxes.map((b) => b.width));
      const gap = 28;
      const room = await nav.evaluate((el) => el.getBoundingClientRect().width);
      expect(used + 3 * (widest + gap)).toBeLessThanOrEqual(room);
    });
  }

  // Menu A (Adel, 16 Dec 2026): one whole piece for each room on the shop's one solid tone, every
  // group in the middle of the window.
  for (const [width, height] of [
    [1001, 700],
    [1366, 768],
    [2560, 1300],
  ] as const) {
    test(`every group's menu shows its pieces in the middle of a ${String(width)}×${String(height)} window`, async ({
      page,
      siteLocale,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/${siteLocale}`);
      const groups = page.locator("header nav > ul > li > a[aria-expanded]");
      await expect(groups).toHaveCount(4);
      for (const group of await groups.all()) {
        const name = (await group.textContent()) ?? "";
        await group.hover();
        const panel = page.locator("header nav").getByRole("region");
        await expect(panel).toHaveAccessibleName(new RegExp(`^${name}`));
        await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
        const menu = await panel.evaluate((el) => ({
          bottom: el.getBoundingClientRect().bottom,
          sideways: el.scrollWidth - el.clientWidth,
          rooms: [...el.querySelectorAll("li")].map((li) => li.getBoundingClientRect()),
          tile: getComputedStyle(el).backgroundColor,
          // How much of the panel, up to its padding, the text of a room sticks out by.
          spill: Math.max(
            ...[...el.querySelectorAll("li")].map((li) => li.scrollWidth - li.clientWidth),
          ),
        }));
        expect(menu.bottom, name).toBeLessThanOrEqual(height);
        expect(menu.sideways, name).toBe(0);
        expect(menu.spill, name).toBeLessThanOrEqual(0);
        expect(menu.tile, name).toBe("rgb(233, 225, 213)");
        expect(new Set(menu.rooms.map((r) => Math.round(r.width))).size, name).toBe(1);
        expect(new Set(menu.rooms.map((r) => Math.round(r.top))).size, name).toBe(1);
        const start = Math.min(...menu.rooms.map((r) => r.left));
        const end = width - Math.max(...menu.rooms.map((r) => r.right));
        expect(Math.abs(start - end), name).toBeLessThanOrEqual(1);
        // Every room has its piece, and its photo has loaded.
        const photos = panel.getByRole("listitem").locator("img");
        await expect(photos, name).toHaveCount(menu.rooms.length);
        for (const photo of await photos.all()) {
          await expect
            .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth), name)
            .toBeGreaterThan(0);
        }
      }
    });
  }

  test("an open menu has no serious accessibility issue", async ({ page, siteLocale }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${siteLocale}`);
    await page.locator("header nav > ul > li > a[aria-expanded]").first().hover();
    const panel = page.locator("header nav").getByRole("region");
    await expect(panel).toBeVisible();
    await panel.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    expect(await seriousA11yIssues(page)).toEqual([]);
  });

  test("the shop words wrap onto a second line, never off the window, with many groups", async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width: 1001, height: 800 });
    await page.goto(`/${siteLocale}`);
    // Twice today's words, as if the owner added many groups in the admin.
    const boxes = await page.locator("header nav > ul").evaluate((ul) => {
      for (const li of [...ul.children]) ul.append(li.cloneNode(true));
      return [...ul.children].map((li) => li.getBoundingClientRect());
    });
    expect(boxes.length).toBe(16);
    for (const box of boxes) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(1001);
    }
    expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBeGreaterThan(1);
  });

  test("the top bar's line stays inside it on the narrowest phones, a longer one in two rows", async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/${siteLocale}`);
    const line = page
      .getByRole("region", { name: siteLocale === "en" ? "Announcements" : "إعلانات" })
      .locator("p:not([inert])");
    /** The room left above and under the words, the link's line counted with them. */
    const room = () =>
      line.evaluate((p) => {
        const words = document.createRange();
        words.selectNodeContents(p);
        const link = p.querySelector("a")?.getBoundingClientRect();
        const bar = (p.parentElement as HTMLElement).getBoundingClientRect();
        const text = words.getBoundingClientRect();
        return {
          over: text.top - bar.top,
          under: bar.bottom - Math.max(text.bottom, link?.bottom ?? 0),
          rows: Math.round(
            p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight),
          ),
        };
      });
    const today = await room();
    expect(today.rows).toBe(1);
    // A longer name for the sale, as the owner may type one.
    await line.evaluate((p) => {
      p.prepend("The long end of season ");
    });
    const long = await room();
    expect(long.rows).toBe(2);
    for (const { over, under } of [today, long]) {
      expect(over).toBeGreaterThanOrEqual(2);
      expect(under).toBeGreaterThanOrEqual(2);
    }
  });

  test("pointing at Furniture opens its room cards", async ({ page, siteLocale }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${siteLocale}`);
    await page
      .getByRole("link", { name: siteLocale === "en" ? "Furniture" : "الأثاث", exact: true })
      .hover();
    const panel = page.getByRole("region", {
      name: siteLocale === "en" ? "Furniture: rooms" : "الأثاث: الغرف",
    });
    await expect(panel).toBeVisible();
    await expect(panel.getByRole("listitem")).toHaveCount(6);
  });

  test("the phone menu opens full screen and shows the rooms", async ({ page, siteLocale }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${siteLocale}`);
    await page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((el) => el.getBoundingClientRect().height)).toBe(812);
    await dialog
      .getByRole("button", { name: siteLocale === "en" ? "Furniture" : "الأثاث" })
      .click();
    await expect(dialog.getByRole("listitem")).toHaveCount(6);
    await expect(dialog.locator("li .bg-tile img")).toHaveCount(6); // a whole piece for each room
    // Clicks reach Back and Close: nothing (top bar, header) covers the menu.
    await dialog.getByRole("button", { name: siteLocale === "en" ? "Back" : "رجوع" }).click();
    await expect(
      dialog.getByRole("button", { name: siteLocale === "en" ? "Furniture" : "الأثاث" }),
    ).toBeFocused();
    await dialog.getByRole("button", { name: siteLocale === "en" ? "Close" : "إغلاق" }).click();
    await expect(dialog).toBeHidden();
    await page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("Escape closes the phone menu after a click on its empty space", async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`/${siteLocale}`);
    await page.getByRole("button", { name: siteLocale === "en" ? "Menu" : "القائمة" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await page.mouse.click(187, 790); // below the last line of the menu
    await expect(dialog).toBeVisible(); // the click reached no link
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });
});

test.describe("header on a touch screen held sideways", () => {
  test.use({ hasTouch: true });

  test("the first tap on Furniture opens its room cards, the second follows the link", async ({
    page,
    siteLocale,
  }) => {
    await page.setViewportSize({ width: 1180, height: 820 });
    await page.goto(`/${siteLocale}`);
    const furniture = page
      .getByRole("navigation", { name: siteLocale === "en" ? "Main" : "القائمة الرئيسية" })
      .getByRole("link", { name: siteLocale === "en" ? "Furniture" : "الأثاث", exact: true });
    await furniture.tap();
    const panel = page.getByRole("region", {
      name: siteLocale === "en" ? "Furniture: rooms" : "الأثاث: الغرف",
    });
    await expect(panel).toBeVisible();
    expect(new URL(page.url()).pathname).toBe(`/${siteLocale}`);
    await furniture.tap();
    await expect(page).toHaveURL(new RegExp(`/${siteLocale}/shop/furniture$`));
  });
});
