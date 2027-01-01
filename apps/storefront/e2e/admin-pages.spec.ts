import type { Page } from "@playwright/test";
import { type Admin, openAdmin, setting, signIn } from "./admin";
import { expect, seriousA11yIssues, test } from "./fixtures";
import { type Storefront, startStorefront } from "./storefront";

// Feature 006 T010 (US1, quickstart Phase 1 steps 3 to 5, FR-003 to FR-006): the Owner changes the
// Returns page on the admin's "Pages" page, with a list and a link, and the site shows it in both
// languages with the day of the save; a part without its Arabic is named and nothing is saved; the
// seller's details show on Terms, and one emptied goes. That Sales and the Workshop are refused is
// integration-tests/http/site-pages.spec.ts and the menu's own test. Everything is put back after.
test.describe.configure({ mode: "serial", timeout: 180_000 });

const run = Date.now().toString(36);
const GIFTS = {
  heading: { en: `Gifts ${run}`, ar: `الهدايا ${run}` },
  text: {
    en: "A gift can come back too:\n- its receipt is its order number\n- see [Warranty](/help/warranty)",
    ar: "يمكن إرجاع الهدية أيضًا:\n- إيصالها هو رقم الطلب\n- اقرأ [الضمان](/help/warranty)",
  },
};
const SELLER = { en: `Casamia Test ${run}`, ar: `كازاميا للاختبار ${run}` };

interface SavedPart {
  part: string;
  value: unknown;
  version: number;
}
let admin: Admin;
let started: SavedPart[];
let storefront: Storefront;

const parts = async () =>
  (
    (await (await admin.api.get("/admin/site-content?of=pages", admin.owner)).json()) as {
      parts: SavedPart[];
    }
  ).parts;
const partOf = async (part: string) =>
  (await parts()).find((one) => one.part === part) as SavedPart;

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  started = await parts();
  storefront = await startStorefront(3209, setting("MEDUSA_BACKEND_URL"));
});

test.afterAll(async () => {
  storefront.process.kill();
  // Each page as it was, even when a test failed half-way.
  for (const { part, value } of started) {
    const now = await partOf(part);
    if (JSON.stringify(now.value) === JSON.stringify(value)) continue;
    const answer = await admin.api.post(`/admin/site-content/${part}`, {
      ...admin.owner,
      data: { value, version: now.version },
    });
    expect(answer.status(), part).toBe(200);
  }
  await admin.api.dispose();
});

/** The Pages page's window of one page. */
async function edit(team: Page, name: string) {
  await team.getByRole("button", { name: `Edit ${name}` }).click();
  const part = team.getByRole("dialog", { name });
  await expect(part).toBeVisible();
  return part;
}
/** Opens the page again until `check` passes: the storefront reads the backend every 2 s. */
const soon = async (page: Page, path: string, check: () => Promise<void>) => {
  await expect(async () => {
    await page.goto(storefront.url + path);
    await check();
  }).toPass({ timeout: 20_000 });
};

test("the Owner adds a part to Returns, and the site shows it in both languages", async ({
  browser,
  page,
}) => {
  const { office, team } = await openAdmin(browser, "/pages");
  await expect(team.getByRole("heading", { name: "Pages", level: 1 })).toBeVisible();
  await expect(team.getByRole("button", { name: /^Edit / })).toHaveCount(10);
  expect(await seriousA11yIssues(team)).toEqual([]);

  const window = await edit(team, "Returns");
  const count = await window.getByRole("group", { name: /^Part \d+$/ }).count();
  await window.getByRole("button", { name: "Add a part" }).click();
  const added = window.getByRole("group", { name: `Part ${String(count + 1)}`, exact: true });
  const field = (name: string) => added.getByRole("textbox", { name, exact: true });
  await field("Heading, English").fill(GIFTS.heading.en);
  await field("Heading, Arabic").fill(GIFTS.heading.ar);
  await field("Text, English").fill(GIFTS.text.en);
  expect(await seriousA11yIssues(team)).toEqual([]);

  // Without its Arabic it is not saved.
  const save = window.getByRole("button", { name: "Save", exact: true });
  await save.click();
  await expect(
    added.getByText(`Part ${String(count + 1)}: the Arabic text is missing`),
  ).toBeVisible();
  await expect(field("Text, Arabic")).toBeFocused();
  expect(await partOf("page_returns")).toEqual(started.find(({ part }) => part === "page_returns"));

  await field("Text, Arabic").fill(GIFTS.text.ar);
  await save.click();
  await expect(window).toBeHidden();
  await expect(
    team.getByText("Returns is saved. The site shows it within 5 minutes."),
  ).toBeVisible();
  await office.close();

  for (const locale of ["en", "ar"] as const) {
    const heading = page.getByRole("heading", { level: 2, name: GIFTS.heading[locale] });
    await soon(page, `/${locale}/help/returns`, () =>
      expect(heading).toBeVisible({ timeout: 1_000 }),
    );
    const part = page.locator("section").filter({ has: heading });
    await expect(part.getByRole("listitem")).toHaveCount(2);
    await expect(part.getByRole("link")).toHaveAttribute("href", `/${locale}/help/warranty`);
    // The day of the save, in Egypt.
    const today = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "ar-EG-u-nu-latn", {
      dateStyle: "long",
      timeZone: "Africa/Cairo",
    }).format(new Date());
    await expect(page.getByRole("main").getByText(today)).toBeVisible();
  }
});

test("the seller's details show on Terms, and one emptied goes", async ({ browser, page }) => {
  const { office, team } = await openAdmin(browser, "/pages");
  const fill = async (details: Record<string, string>) => {
    const window = await edit(team, "Seller's details");
    for (const [label, text] of Object.entries(details)) {
      await window.getByRole("textbox", { name: label, exact: true }).fill(text);
    }
    await window.getByRole("button", { name: "Save", exact: true }).click();
    await expect(window).toBeHidden();
  };
  await fill({
    "Legal name, English": SELLER.en,
    "Legal name, Arabic": SELLER.ar,
    "Tax card number": "123-456-789",
  });
  for (const locale of ["en", "ar"] as const) {
    await soon(page, `/${locale}/terms`, async () => {
      await expect(page.getByText(SELLER[locale])).toBeVisible({ timeout: 1_000 });
      await expect(page.getByText("123-456-789")).toBeVisible({ timeout: 1_000 });
    });
    expect(await seriousA11yIssues(page)).toEqual([]);
  }
  await fill({ "Tax card number": "" });
  await office.close();
  await soon(page, "/en/terms", async () => {
    await expect(page.getByText(SELLER.en)).toBeVisible({ timeout: 1_000 });
    await expect(page.getByText("123-456-789")).toHaveCount(0, { timeout: 1_000 });
  });
});
