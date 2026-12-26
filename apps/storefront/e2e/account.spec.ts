import type { BrowserContext, Page } from "@playwright/test";
import { emailFor, shopper, signIn } from "./account";
import { type Admin, type Fee, feesOf, setFees, signIn as signInAdmin } from "./admin";
import { cashOnDelivery, expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { BASE_URL } from "./site";

// T112, US6, quickstart Phase 5 steps 1–3, in both languages, on the seeded backend: signing in
// with the link read from Mailpit, the account made the first time, a link that works once; an
// order placed signed in with "Save this address for next time", then the history and the next
// checkout filled in on another browser, with an older guest order of the same email; the bag on
// two browsers, and a guest bag joining the account's. Then axe on every account page at the four
// widths. Each shopper has a browser of their own; Alexandria's fee is set to EGP 1,500 and put
// back.
test.describe.configure({ mode: "serial", timeout: 240_000 });

const run = Date.now().toString(36);

const words = {
  en: {
    account: "Your account",
    who: (email: string) => `Signed in as \u2066${email}\u2069`,
    none: "You have no orders yet.",
    expired: "This link can't be used",
    newLink: "Email me a new link",
    signOut: "Sign out",
    signedOut: "You're signed out.",
    order: (number: string) => `Order ${number}`,
    add: "Add to bag",
    close: "Close",
    name: "Full name",
    mobile: "Mobile",
    email: "Email",
    governorate: "Governorate",
    city: "City or area",
    street: "Street",
    building: "Building",
    alexandria: "Alexandria",
    fee: "EGP 1,500",
    place: "Place order",
    keep: "Save this address for next time",
    saved: "Saved addresses",
    guest: "Sign in to use your saved details.",
    bag: (count: number) => `Bag (${String(count)})`,
    addresses: "Addresses",
    addAddress: "+ Add an address",
    wishlist: "Wishlist",
  },
  ar: {
    account: "حسابك",
    who: (email: string) => `أنت مسجّل الدخول بالبريد \u2066${email}\u2069`,
    none: "لا توجد طلبات بعد.",
    expired: "لا يمكن استخدام هذا الرابط",
    newLink: "أرسل لي رابطًا جديدًا",
    signOut: "تسجيل الخروج",
    signedOut: "تم تسجيل خروجك.",
    order: (number: string) => `طلب ${number}`,
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    alexandria: "الإسكندرية",
    fee: "1,500 ج.م",
    place: "تأكيد الطلب",
    keep: "احفظ هذا العنوان للمرة القادمة",
    saved: "العناوين المحفوظة",
    guest: "سجّل الدخول لاستخدام بياناتك المحفوظة.",
    bag: (count: number) => `الحقيبة (${String(count)})`,
    addresses: "العناوين",
    addAddress: "+ أضف عنوانًا",
    wishlist: "المفضلة",
  },
} as const;

let admin: Admin;
let feesBefore: Fee[];
/** A signed-in browser's cookies and one of its orders, for the pages checked with axe. */
type State = Awaited<ReturnType<BrowserContext["storageState"]>>;
const kept: Partial<Record<Locale, { state: State; order: string }>> = {};

test.beforeAll(async ({ playwright }) => {
  admin = await signInAdmin(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
});

test.afterAll(async () => {
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** Adds a piece with one size: nothing to choose. */
async function addPiece(page: Page, locale: Locale, handle: string) {
  await page.goto(`/${locale}/products/${handle}`);
  await page.getByRole("button", { name: words[locale].add }).click();
  await page.getByRole("dialog").getByRole("button", { name: words[locale].close }).click();
}

const field = (page: Page, label: string) =>
  page.getByRole("main").getByLabel(label, { exact: true });

/** Mona's details to Alexandria, on the street given. */
async function fillIn(page: Page, locale: Locale, street: string, email?: string) {
  const t = words[locale];
  await field(page, t.name).fill("Mona Hassan");
  await field(page, t.mobile).fill("010 1234 5678");
  if (email !== undefined) await field(page, t.email).fill(email);
  await field(page, t.city).fill("Smouha");
  await field(page, t.street).fill(street);
  await field(page, t.building).fill("12");
  await field(page, t.governorate).selectOption({ label: t.alexandria });
  // The fee is in the total shown before placing, or the shop says the total has changed.
  await expect(page.locator("aside dl")).toContainText(t.fee);
}

/** Places the order and gives its number, from its page. */
async function place(page: Page, locale: Locale) {
  await cashOnDelivery(page, locale).check();
  await page.getByRole("button", { name: words[locale].place, exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${locale}/orders/[^/]+/[^/?]+\\?placed=1$`));
  const heading = await page.getByRole("heading", { level: 2, name: /\d/ }).textContent();
  const number = /\d+/.exec(heading ?? "")?.[0];
  expect(number, "the order's number").toBeDefined();
  return number as string;
}

for (const locale of ["en", "ar"] as const) {
  test(`signs in with the emailed link, the account made; the link works once (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const email = emailFor("new", locale, run);
    const { context, page } = await shopper(browser);
    const link = await signIn(page, request, locale, email);
    await expect(page).toHaveURL(new RegExp(`/${locale}/account$`));
    await expect(page.getByRole("heading", { level: 1, name: t.account })).toBeVisible();
    await expect(page.getByText(t.who(email))).toBeVisible();
    await expect(page.getByText(t.none)).toBeVisible();

    await page.goto(link);
    await expect(page.getByRole("heading", { level: 1, name: t.expired })).toBeVisible();
    await expect(page.getByRole("main").getByRole("textbox")).toHaveValue(email);
    await expect(page.getByRole("button", { name: t.newLink })).toBeVisible();
    await context.close();
  });

  test(`an order placed signed in is in the history on another browser, the next checkout filled in (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const email = emailFor("mona", locale, run);

    // An older guest order with the same email.
    const guest = await shopper(browser);
    await addPiece(guest.page, locale, "akhmim-throw");
    await guest.page.goto(`/${locale}/checkout`);
    await expect(guest.page.getByRole("link", { name: t.guest })).toBeVisible();
    await fillIn(guest.page, locale, "Fawzy Moaz Street", email);
    const asGuest = await place(guest.page, locale);
    await guest.context.close();

    // Signed in: the guest order is there; a new address kept for next time.
    const one = await shopper(browser);
    await signIn(one.page, request, locale, email);
    await expect(one.page.getByRole("link", { name: t.order(asGuest), exact: true })).toBeVisible();
    await addPiece(one.page, locale, "damietta-cushion");
    await one.page.goto(`/${locale}/checkout`);
    await expect(one.page.getByRole("link", { name: t.guest })).toHaveCount(0);
    await expect(field(one.page, t.email)).toHaveValue(email);
    await expect(one.page.getByLabel(t.keep)).toBeChecked();
    await fillIn(one.page, locale, "Port Said Street");
    const signedIn = await place(one.page, locale);
    await one.page.goto(`/${locale}/account`);
    await one.page.getByRole("button", { name: t.signOut }).click();
    await expect(one.page).toHaveURL(new RegExp(`/${locale}/account/sign-in\\?out=1$`));
    await expect(one.page.getByText(t.signedOut)).toBeVisible();
    await expect(one.page.getByRole("link", { name: t.bag(0), exact: true })).toBeVisible();
    await one.context.close();

    // Another browser: both orders, newest first; checkout filled in from the saved address.
    const two = await shopper(browser);
    await signIn(two.page, request, locale, email);
    await expect(two.page.getByRole("main").getByRole("link", { name: /\d/ })).toHaveText([
      t.order(signedIn),
      t.order(asGuest),
    ]);
    const order = await two.page
      .getByRole("link", { name: t.order(signedIn), exact: true })
      .getAttribute("href");
    await addPiece(two.page, locale, "akhmim-throw");
    await two.page.goto(`/${locale}/checkout`);
    await expect(field(two.page, t.name)).toHaveValue("Mona Hassan");
    await expect(field(two.page, t.mobile)).toHaveValue("01012345678");
    await expect(field(two.page, t.street)).toHaveValue("Port Said Street");
    await expect(field(two.page, t.governorate)).toHaveValue("eg-alx");
    await expect(two.page.getByLabel(t.saved).locator("option:checked")).toContainText(
      "Port Said Street 12",
    );
    kept[locale] = { state: await two.context.storageState(), order: order ?? "" };
    await two.context.close();
  });

  test(`the bag follows the account on another browser, and a guest bag joins it (${locale})`, async ({
    browser,
    request,
  }) => {
    const t = words[locale];
    const email = emailFor("bag", locale, run);
    const a = await shopper(browser);
    await signIn(a.page, request, locale, email);
    await addPiece(a.page, locale, "akhmim-throw");

    // A guest's bag on another browser joins the account's on signing in.
    const b = await shopper(browser);
    await addPiece(b.page, locale, "damietta-cushion");
    await expect(b.page.getByRole("link", { name: t.bag(1), exact: true })).toBeVisible();
    await signIn(b.page, request, locale, email);
    await b.page.goto(`/${locale}/bag`);
    await expect(b.page.getByRole("link", { name: t.bag(2), exact: true })).toBeVisible();

    // The first browser's bag is the same.
    await a.page.goto(`/${locale}/bag`);
    await expect(a.page.getByRole("link", { name: t.bag(2), exact: true })).toBeVisible();
    await a.context.close();
    await b.context.close();
  });
}

for (const locale of ["en", "ar"] as const) {
  test(`every account page passes axe and fits at every width (${locale})`, async ({ browser }) => {
    const t = words[locale];
    const state = kept[locale];
    expect(state, "the order test ran first").toBeDefined();
    const fits = async (page: Page, where: string) => {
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

    // Signed out: the sign-in page, and a link that can't be used.
    const guest = await shopper(browser);
    await guest.page.goto(`/${locale}/account/sign-in`);
    await fits(guest.page, "sign in");
    await guest.page.goto(`/${locale}/account/sign-in/link?email=a%40example.com&key=used`);
    await expect(guest.page.getByRole("heading", { level: 1, name: t.expired })).toBeVisible();
    await fits(guest.page, "a used link");
    await guest.context.close();

    // Signed in: the orders, one order, the addresses with the fields open, the wishlist and
    // checkout filled in.
    const signedIn = await browser.newContext({ baseURL: BASE_URL, storageState: state?.state });
    const page = await signedIn.newPage();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/${locale}/account`);
    await fits(page, "the orders");
    await page.goto(state?.order ?? "");
    await fits(page, "one order");
    await page.goto(`/${locale}/account/addresses`);
    await page.getByRole("button", { name: t.addAddress }).click();
    await fits(page, "the addresses");
    await page.goto(`/${locale}/account/wishlist`);
    await fits(page, "the wishlist");
    await page.goto(`/${locale}/checkout`);
    await expect(page.getByLabel(t.saved)).toBeVisible();
    await fits(page, "checkout signed in");
    await signedIn.close();
  });
}
