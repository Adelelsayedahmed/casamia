import type { Page } from "@playwright/test";
import { emailFor, shopper, signIn, signInHere } from "./account";
import { type Admin, signIn as signInAdmin } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";

// T122, US7, quickstart Phase 5 step 4, in both languages, on the seeded backend: two pieces saved
// and one removed, the list the same on another browser; a guest who saves is asked to sign in,
// and the piece is saved once in; a piece taken off the shop leaves the wishlist (it is taken off
// through the Admin API for a moment and put back). Then axe on the wishlist page and the product
// page's "Save to wishlist" at the four widths.
test.describe.configure({ mode: "serial", timeout: 240_000 });

const run = Date.now().toString(36);

const words = {
  en: {
    save: "Save to wishlist",
    saved: "Saved to your wishlist",
    title: "Your wishlist",
    remove: (name: string) => `Remove ${name} from your wishlist`,
    none: 'Nothing saved yet. Press "Save to wishlist" on any piece to keep it here.',
    note: (name: string) =>
      `Sign in to save the ${name} to your wishlist. It's saved as soon as you're in.`,
    throw: "Akhmim throw",
    cushion: "Damietta cushion",
  },
  ar: {
    save: "أضف إلى المفضلة",
    saved: "محفوظ في المفضلة",
    title: "المفضلة",
    remove: (name: string) => `إزالة ${name} من المفضلة`,
    none: "لا شيء محفوظ بعد. اضغط «أضف إلى المفضلة» على أي قطعة لتحفظها هنا.",
    note: (name: string) => `سجّل الدخول لحفظ ${name} في المفضلة. سيُحفظ بمجرد تسجيل دخولك.`,
    throw: "شال أخميم",
    cushion: "وسادة دمياط",
  },
} as const;

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await signInAdmin(playwright);
});

test.afterAll(async () => {
  await admin.api.dispose();
});

const saveButton = (page: Page, locale: Locale) =>
  page.getByRole("main").getByRole("button", { name: words[locale].save, exact: true });
const savedButton = (page: Page, locale: Locale) =>
  page.getByRole("main").getByRole("button", { name: words[locale].saved, exact: true });
/** The names on the wishlist page, as its tiles show them. */
const savedNames = (page: Page) =>
  page.getByRole("main").getByRole("listitem").locator(".font-serif");

async function save(page: Page, locale: Locale, handle: string) {
  await page.goto(`/${locale}/products/${handle}`);
  await saveButton(page, locale).click();
  await expect(savedButton(page, locale)).toBeVisible();
}

/** Takes a piece off the shop through the Admin API, or puts it back. */
async function setShown(handle: string, shown: boolean) {
  const found = await admin.api.get("/admin/products", {
    ...admin.owner,
    params: { handle, fields: "id" },
  });
  const id = ((await found.json()) as { products: { id: string }[] }).products[0]?.id;
  expect(id).toBeDefined();
  const answer = await admin.api.post(`/admin/products/${id as string}`, {
    ...admin.owner,
    data: { status: shown ? "published" : "draft" },
  });
  expect(answer.status()).toBe(200);
}

for (const locale of ["en", "ar"] as const) {
  test(`saves two pieces, removes one, and the other browser shows the same (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const email = emailFor("wish", locale, run);
    const one = await shopper(browser);
    await signIn(one.page, request, locale, email);
    await save(one.page, locale, "akhmim-throw");
    await save(one.page, locale, "damietta-cushion");
    await one.page.goto(`/${locale}/account/wishlist`);
    await expect(savedNames(one.page)).toHaveText([t.cushion, t.throw]);
    await one.page.getByRole("button", { name: t.remove(t.cushion) }).click();
    await expect(savedNames(one.page)).toHaveText([t.throw]);

    // Pressed again on the product page, a saved piece leaves the wishlist.
    await one.page.goto(`/${locale}/products/akhmim-throw`);
    await savedButton(one.page, locale).click();
    await expect(saveButton(one.page, locale)).toBeVisible();
    await save(one.page, locale, "akhmim-throw");

    const two = await shopper(browser);
    await signIn(two.page, request, locale, email);
    await two.page.goto(`/${locale}/account/wishlist`);
    await expect(savedNames(two.page)).toHaveText([t.throw]);
    await two.page.goto(`/${locale}/products/akhmim-throw`);
    await expect(savedButton(two.page, locale)).toBeVisible();

    // Taken off the shop, it leaves the wishlist; put back, it returns.
    await setShown("akhmim-throw", false);
    try {
      await two.page.goto(`/${locale}/account/wishlist`);
      await expect(two.page.getByText(t.none)).toBeVisible();
    } finally {
      await setShown("akhmim-throw", true);
    }
    await two.page.reload();
    await expect(savedNames(two.page)).toHaveText([t.throw]);
    await one.context.close();
    await two.context.close();
  });

  test(`a guest who saves signs in first, and the piece is saved once in (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const { context, page } = await shopper(browser);
    await page.goto(`/${locale}/products/damietta-cushion`);
    await saveButton(page, locale).click();
    await expect(page).toHaveURL(
      new RegExp(
        `/${locale}/account/sign-in\\?next=%2F${locale}%2Fproducts%2Fdamietta-cushion&save=`,
      ),
    );
    await expect(page.getByText(t.note(t.cushion))).toBeVisible();
    await signInHere(page, request, locale, emailFor("guest-wish", locale, run));
    await expect(page).toHaveURL(new RegExp(`/${locale}/products/damietta-cushion$`));
    await expect(savedButton(page, locale)).toBeVisible();
    await page.goto(`/${locale}/account/wishlist`);
    await expect(savedNames(page)).toHaveText([t.cushion]);
    await context.close();
  });
}

test("the wishlist and Save to wishlist pass axe and fit at every width", async ({
  browser,
  request,
}) => {
  const { context, page } = await shopper(browser);
  const fits = async (where: string) => {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(await seriousA11yIssues(page), `${where} at ${String(width)} px`).toEqual([]);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${where} at ${String(width)} px`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  };
  await signIn(page, request, "en", emailFor("axe-wish", "en", run));
  for (const locale of ["en", "ar"] as const) {
    await page.goto(`/${locale}/account/wishlist`);
    await expect(page.getByText(words[locale].none)).toBeVisible();
    await fits(`/${locale}/account/wishlist, empty`);
  }
  for (const locale of ["en", "ar"] as const) {
    await save(page, locale, locale === "en" ? "akhmim-throw" : "damietta-cushion");
    await fits(`/${locale} product page, saved`);
    await page.goto(`/${locale}/account/wishlist`);
    await expect(savedNames(page)).toHaveCount(locale === "en" ? 1 : 2);
    await fits(`/${locale}/account/wishlist`);
  }
  await context.close();
});
