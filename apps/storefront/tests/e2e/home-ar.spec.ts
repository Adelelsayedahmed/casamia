import { expect, test } from "@playwright/test";

// Spec US2 acceptance 1–5, FR-015 to FR-017.
const ALLOWED_LATIN = ["CASAMIA", "Visa", "Mastercard", "meeza", "Apple Pay", "valU", "English"];

test.describe("Arabic homepage", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/ar");
  });

  test("all visible text is Arabic, apart from the wordmark, brands and the switch", async ({
    page,
  }) => {
    const text = await page.evaluate(() => document.body.innerText);
    let rest = text;
    for (const word of ALLOWED_LATIN) rest = rest.split(word).join(" ");
    expect(rest.match(/[A-Za-z]+/g) ?? []).toEqual([]);
  });

  test("numbers use Western digits and prices read 48,000 ج.م", async ({ page }) => {
    const text = await page.evaluate(() => document.body.innerText);
    expect(text).not.toMatch(/[٠-٩۰-۹]/);
    await expect(page.locator('[data-section="picked"]')).toContainText("48,000 ج.م");
    await expect(page.locator('[data-section="rooms"]')).toContainText("38 قطعة");
  });

  test("Arabic text uses IBM Plex Sans Arabic, the wordmark keeps its serif", async ({ page }) => {
    const family = (selector: string) =>
      page
        .locator(selector)
        .first()
        .evaluate((el) => getComputedStyle(el).fontFamily);
    for (const selector of ["body", ".head h2", ".hcap h1", ".sr-h h2"]) {
      expect(await family(selector), selector).toMatch(/plex.?arabic/i);
    }
    expect(await family(".logo")).toMatch(/cormorant/i);
  });

  test("the drawer slides in from the left and speaks Arabic", async ({ page }) => {
    await page.getByRole("link", { name: "احجز استشارة مجانية" }).click();
    const dialog = page.getByRole("dialog", { name: "احجز استشارة مجانية" });
    await expect(dialog).toBeVisible();
    await expect
      .poll(async () => (await dialog.boundingBox())?.x ?? -1, { timeout: 3_000 })
      .toBe(0);
    await dialog.getByRole("button", { name: "اطلب الموعد" }).click();
    await expect(dialog.getByText("من فضلك اكتب اسمك الكامل.")).toBeVisible();
    await dialog.getByLabel("الاسم الكامل").fill("عادل السيد");
    await dialog.getByLabel("رقم الموبايل").fill("01012345678");
    await dialog.getByRole("button", { name: "اطلب الموعد" }).click();
    await expect(dialog.getByRole("heading", { name: "شكرًا، عادل." })).toBeVisible();
    await expect(dialog).toContainText("في المعرض");
  });

  test("the hero caption and counter sit mirrored", async ({ page }) => {
    const caption = await page.getByTestId("hero-caption").boundingBox();
    const counter = await page.getByTestId("hero-counter").boundingBox();
    expect(caption && counter && caption.x > counter.x).toBe(true);
  });
});
