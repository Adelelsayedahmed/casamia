import { expect, test } from "@playwright/test";

// Spec US1 acceptance 1–7, quickstart.md §2.
test.describe("English homepage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/en");
  });

  test("shows the eleven sections in the mockup's order", async ({ page }) => {
    const order = await page
      .locator("[data-section]")
      .evaluateAll((els) => els.map((e) => e.getAttribute("data-section")));
    expect(order).toEqual([
      "top-bar",
      "header",
      "hero",
      "sale",
      "rooms",
      "storage",
      "textiles-decor",
      "picked",
      "made-to-measure",
      "showroom",
      "footer",
    ]);
  });

  test("while the sale is on, the top bar shows only the sale line", async ({ page }) => {
    const bar = page.locator('[data-section="top-bar"]');
    await expect(bar.getByText("The Winter Sale: up to 20% off")).toBeVisible();
    await expect(bar.getByRole("link", { name: "Shop the sale" })).toBeVisible();
    await expect(bar.getByText("Delivered and installed anywhere in Egypt")).toBeHidden();
  });

  test("the hero changes photo about every 8 seconds", async ({ page }) => {
    const counter = page.getByTestId("hero-counter");
    await expect(counter).toHaveText("01 / 04");
    await expect(counter).toHaveText("02 / 04", { timeout: 10_000 });
    await expect(page.getByTestId("hero-caption")).toHaveText("The bedroom, in evening light", {
      timeout: 3_000,
    });
  });

  test("a progress bar jumps to its photo", async ({ page }) => {
    await page.getByRole("button", { name: "Show photo 3" }).click();
    await expect(page.getByTestId("hero-counter")).toHaveText("03 / 04");
    await expect(page.getByRole("button", { name: "Show photo 3" })).toHaveAttribute(
      "aria-current",
      "true",
    );
  });

  test("after the hero the header turns solid and WhatsApp appears", async ({ page }) => {
    const header = page.locator("header.hd");
    const whatsapp = page.getByRole("link", { name: "Chat with us on WhatsApp" });
    await expect(header).not.toHaveClass(/solid/);
    await expect(whatsapp).toBeHidden();
    await page.evaluate(() => window.scrollTo(0, window.innerHeight));
    await expect(header).toHaveClass(/solid/);
    await expect(whatsapp).toBeVisible();
    await expect(whatsapp).toHaveAttribute("href", "https://wa.me/201000000000");
  });

  test("the booking drawer works with a keyboard alone", async ({ page }) => {
    const opener = page.getByRole("link", { name: "Book a free consultation" });
    await opener.focus();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Book a free consultation" });
    await expect(dialog).toBeVisible();
    const name = dialog.getByLabel("Full name");
    const mobile = dialog.getByLabel("Mobile");
    const send = dialog.getByRole("button", { name: "Request appointment" });
    await expect(name).toBeFocused();

    // Empty: a message on the name, focus on it.
    await send.focus();
    await page.keyboard.press("Enter");
    await expect(dialog.getByText("Please enter your full name.")).toBeVisible();
    await expect(name).toBeFocused();
    await expect(name).toHaveAttribute("aria-invalid", "true");

    // Invalid mobile: a message on the mobile, focus on it.
    await page.keyboard.type("Adel Elsayed");
    await mobile.fill("013 1234 5678");
    await send.focus();
    await page.keyboard.press("Enter");
    await expect(dialog.getByText(/Please enter an Egyptian mobile number/)).toBeVisible();
    await expect(mobile).toBeFocused();

    // Valid: the thank-you summary.
    await mobile.fill("010 1234 5678");
    await send.focus();
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("heading", { name: "Thank you, Adel." })).toBeVisible();
    await expect(dialog).toContainText("at the showroom");
    await expect(dialog).toContainText(/on \S+ \d{1,2} \S+ at 15:00/);
    await expect(dialog).toContainText("+20 010 1234 5678");

    // Escape closes it and focus returns to the link.
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("Close and a click outside also close the drawer", async ({ page }) => {
    const opener = page.getByRole("link", { name: "Book a free consultation" });
    const dialog = page.getByRole("dialog", { name: "Book a free consultation" });

    await opener.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Close" }).first().click();
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();

    await opener.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(40, 400); // the dimmed backdrop, away from the drawer
    await expect(dialog).toBeHidden();
  });

  test("the newsletter checks the email, then thanks the visitor", async ({ page }) => {
    const footer = page.locator('[data-section="footer"]');
    const email = footer.getByLabel("Email address");
    await email.fill("not-an-email");
    await footer.getByRole("button", { name: "Subscribe" }).click();
    await expect(footer.getByText("Please enter a valid email address.")).toBeVisible();
    await expect(email).toBeFocused();
    await email.fill("adel@example.com");
    await footer.getByRole("button", { name: "Subscribe" }).click();
    await expect(footer.getByRole("status")).toBeVisible();
    await expect(email).toHaveCount(0);
  });

  for (const [name, path] of [
    ["Living", "/en/living"],
    ["Search", "/en/search"],
    ["Bag (0)", "/en/bag"],
  ] as const) {
    test(`"${name}" opens a coming-soon page`, async ({ page }) => {
      await page.getByRole("link", { name, exact: true }).first().click();
      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
      // No hero on this page: solid header and WhatsApp from the start.
      await expect(page.locator("header.hd")).toHaveClass(/solid/);
      await expect(page.getByRole("link", { name: "Chat with us on WhatsApp" })).toBeVisible();
      expect((await page.request.get(path)).status()).toBe(200);
    });
  }

  test("an unknown address shows the not-found page", async ({ page }) => {
    const response = await page.goto("/en/nope");
    expect(response?.status()).toBe(404);
    const main = page.locator("main");
    await expect(main.getByRole("heading", { name: "Page not found" })).toBeVisible();
    await expect(main.getByRole("link", { name: "English homepage" })).toHaveAttribute(
      "href",
      "/en",
    );
    await expect(main.getByRole("link", { name: "العربية" })).toHaveAttribute("href", "/ar");
  });

  for (const width of [320, 3200]) {
    test(`nothing overflows sideways at ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/en");
      const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(scroll).toBeLessThanOrEqual(client);
      // The blocks the mockup caps (designer spread, showroom photo) stay within 1800 px.
      for (const selector of [".studio", ".sr-im"]) {
        const w = await page.locator(selector).evaluate((e) => e.getBoundingClientRect().width);
        expect(w, selector).toBeLessThanOrEqual(1800);
      }
    });
  }
});

test.describe("English homepage on a phone @phone", () => {
  test("the header shows Menu and Bag (0), and the menu opens and closes", async ({ page }) => {
    await page.goto("/en");
    const header = page.locator("header.hd");
    const menuButton = header.getByRole("button", { name: "Menu" });
    await expect(menuButton).toBeVisible();
    await expect(header.getByRole("link", { name: "Bag (0)" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Rooms" })).toBeHidden();

    await menuButton.click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("link", { name: "Made to measure" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();
  });
});
