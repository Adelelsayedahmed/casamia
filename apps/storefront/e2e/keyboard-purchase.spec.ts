import { type Locator, type Page } from "@playwright/test";
import { ownAddress, shopper } from "./account";
import {
  type Admin,
  type Fee,
  feesOf,
  markDelivered,
  nileSofa,
  onlyVariant,
  setFees,
  setting,
  signIn,
} from "./admin";
import { cashOnDelivery, expect, type Locale, test } from "./fixtures";
import { addToBag, askFor, placeBag, placeSofa } from "./orders";
import { standInUrl } from "./paymob";
import { startStorefront } from "./storefront";

// T145, SC-010: a whole purchase with the keyboard alone, in both languages: from a product page
// (a size picked with the arrow keys), "Add to bag", the bag, checkout's fields and governorate,
// to "Place order" and the confirmation. Every stop shows a focus mark. Sets Alexandria's fee to
// EGP 1,500 and puts it back after.
// Feature 004 (T110): the same purchase paid online on the Paymob stand-in, and the page of a
// payment the team asked for, by keyboard alone too. Paymob's own page is Paymob's to make usable;
// the stand-in's is pressed by keyboard so the whole way is.
// Feature 005 (T123): a consultation booked in the homepage's drawer, and glasses returned from the
// order's page.
// Feature 006 (T065): the whole way from the homepage, with the cookie notice open to the end, on a
// storefront of its own (port 3213) that measures. Nothing that gets the focus may be hidden behind
// the notice, or anything else (WCAG 2.4.11).
test.describe.configure({ mode: "serial", timeout: 180_000 });

const words = {
  en: {
    size: "220 cm",
    add: "Add to bag",
    view: "View bag",
    checkout: "Checkout",
    name: "Full name",
    mobile: "Mobile",
    email: "Email",
    governorate: "Governorate",
    alexandria: "Alexandria",
    city: "City or area",
    street: "Street",
    building: "Building",
    place: "Place order",
    total: ["Total", "EGP 69,500"],
    thanks: "Thank you, Mona.",
    placePay: "Place order and pay",
    pay: "Pay EGP 20,850",
    paid: "Thank you, Mona",
    viewOrder: "View your order",
    book: "Book a free consultation",
    note: "Anything we should know?",
    submit: "Request appointment",
    booked: "Thank you, Mona.",
    ask: "Ask to return",
    glasses: /Rosetta glasses/,
    why: "Why",
    changedMind: "I changed my mind",
    showroom: /^I bring them to the showroom/,
    explanation: "Anything to add? Optional",
    back: ["You get back", "EGP 1,200"],
    send: "Send request",
    asked: "Waiting for our answer",
    cookies: "Cookies",
  },
  ar: {
    size: "220 سم",
    add: "أضف إلى الحقيبة",
    view: "عرض الحقيبة",
    checkout: "إتمام الطلب",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني",
    governorate: "المحافظة",
    alexandria: "الإسكندرية",
    city: "المدينة أو المنطقة",
    street: "الشارع",
    building: "رقم العمارة",
    place: "تأكيد الطلب",
    total: ["الإجمالي", "69,500 ج.م"],
    thanks: "شكرًا، Mona.",
    placePay: "تأكيد الطلب والدفع",
    pay: "ادفع 20,850 ج.م",
    paid: "شكرًا، Mona",
    viewOrder: "عرض طلبك",
    book: "احجز استشارة مجانية",
    note: "هل هناك ما يجب أن نعرفه؟",
    submit: "اطلب الموعد",
    booked: "شكرًا، Mona.",
    ask: "طلب إرجاع",
    glasses: /أكواب رشيد/,
    why: "السبب",
    changedMind: "غيّرت رأيي",
    showroom: /^أحضرها إلى المعرض/,
    explanation: "هل تريد إضافة شيء؟ اختياري",
    back: ["المبلغ الذي تسترده", "1,200 ج.م"],
    send: "إرسال الطلب",
    asked: "في انتظار ردنا",
    cookies: "ملفات تعريف الارتباط",
  },
} as const;

const CONSULTATIONS = "/admin/consultations";
/** Whose bookings these are. */
const MOBILE = `012${String(Date.now()).slice(-8)}`;

let admin: Admin;
let feesBefore: Fee[];

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  feesBefore = await feesOf(admin, ["eg-alx"]);
  await setFees(admin, [{ code: "eg-alx", fee: 1_500 }]);
});

test.afterAll(async () => {
  // The bookings of this run, known by their mobile, are not left waiting for the team.
  const answer = await admin.api.get(CONSULTATIONS, admin.owner);
  const { consultations } = (await answer.json()) as {
    consultations: { id: string; version: string; mobile: string }[];
  };
  for (const { id, version, mobile } of consultations) {
    if (mobile !== `+2${MOBILE}`) continue;
    await admin.api.post(`${CONSULTATIONS}/${id}/cancel`, { ...admin.owner, data: { version } });
  }
  await setFees(admin, feesBefore);
  await admin.api.dispose();
});

/** Whether the focused element, or the label or box drawn around it, shows a focus mark. */
const focusMarkShows = (page: Page) =>
  page.evaluate(() => {
    const marked = (element: Element | null | undefined) => {
      if (element == null) return false;
      const style = getComputedStyle(element);
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      return outline || style.boxShadow !== "none";
    };
    const focused = document.activeElement;
    return marked(focused) || marked(focused?.closest("label")) || marked(focused?.parentElement);
  });

/** Whether any of the focused element, or of the label around it, can be seen: nothing lies over it. */
const focusIsSeen = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement;
    const drawn = focused?.closest("label") ?? focused;
    if (drawn == null) return false;
    const across = [0.1, 0.5, 0.9];
    return [...drawn.getClientRects()].some(({ left, top, width, height }) =>
      across.some((x) =>
        across.some((y) => {
          const hit = document.elementFromPoint(left + width * x, top + height * y);
          return hit !== null && (drawn.contains(hit) || hit.contains(drawn));
        }),
      ),
    );
  });

/**
 * Presses Tab until `target` has the focus (at most `most` times), and checks that it can be seen
 * and shows a focus mark.
 */
async function tabTo(page: Page, target: Locator, most = 120) {
  await expect(target).toBeAttached();
  for (let presses = 0; presses < most; presses += 1) {
    if (await target.evaluate((element) => element === document.activeElement)) break;
    await page.keyboard.press("Tab");
  }
  await expect(target).toBeFocused();
  expect(await focusMarkShows(page), `a focus mark on ${String(target)}`).toBe(true);
  await expect.poll(() => focusIsSeen(page), `${String(target)} can be seen`).toBe(true);
}

/** From the sofa's page to checkout's ways to pay, its fields typed and the total read. */
async function toThePayment(page: Page, locale: Locale) {
  const t = words[locale];
  const field = (label: string) => page.getByRole("main").getByLabel(label, { exact: true });

  // The product page: the size with the arrow keys, then "Add to bag".
  const size = page.getByRole("radio", { name: t.size, exact: true });
  // Tab stops on the group's chosen size; the arrow keys move the choice.
  const group = await size.getAttribute("name");
  await tabTo(page, page.locator(`input[type="radio"][name="${String(group)}"]:checked`));
  for (let presses = 0; presses < 6 && !(await size.isChecked()); presses += 1) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(size).toBeChecked();
  await tabTo(page, page.getByRole("button", { name: t.add }));
  await page.keyboard.press("Enter");

  // The panel that says it was added: "View bag", then the bag's "Checkout".
  await tabTo(page, page.getByRole("dialog").getByRole("link", { name: t.view }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${locale}/bag$`));
  await tabTo(page, page.getByRole("link", { name: t.checkout, exact: true }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(new RegExp(`/${locale}/checkout$`));

  // Checkout's fields, typed; the governorate picked by typing its name.
  const email = `mona+keys${locale}${String(Date.now())}@example.com`;
  for (const [label, text] of [
    [t.name, "Mona Hassan"],
    [t.mobile, "010 1234 5678"],
    [t.email, email],
  ] as const) {
    await tabTo(page, field(label));
    await page.keyboard.type(text);
  }
  // The arrow keys move the governorate, on any keyboard layout (typing a name needs a layout
  // with its letters; the test's typing sends Arabic letters without key presses).
  await tabTo(page, field(t.governorate));
  const chosen = field(t.governorate).locator("option:checked");
  for (let presses = 0; presses < 30; presses += 1) {
    if ((await chosen.textContent()) === t.alexandria) break;
    await page.keyboard.press("ArrowDown");
  }
  await expect(chosen).toHaveText(t.alexandria);
  for (const [label, text] of [
    [t.city, "Smouha"],
    [t.street, "Fawzy Moaz Street"],
    [t.building, "12"],
  ] as const) {
    await tabTo(page, field(label));
    await page.keyboard.type(text);
  }

  // A shopper reads the total, with Alexandria's fee, before placing (as checkout.spec.ts). The
  // arrow keys passed Cairo and Giza: three saves in turn, about a second each on a slow machine.
  const summary = () =>
    page
      .locator("aside dl > div")
      .evaluateAll((rows) =>
        rows.map((row) => [...row.children].map((cell) => cell.textContent.trim())),
      );
  await expect.poll(summary, { timeout: 15_000 }).toContainEqual([...t.total]);
}

/** Paymob's page (the stand-in's) for `amount`, paid by keyboard. */
async function payOnPaymob(page: Page, amount: string) {
  await expect(page).toHaveURL(new RegExp(`^${standInUrl()}/unifiedcheckout/`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Pay ${amount}`);
  await tabTo(page, page.getByRole("button", { name: "Pay", exact: true }));
  await page.keyboard.press("Enter");
}

for (const locale of ["en", "ar"] as const satisfies readonly Locale[]) {
  const t = words[locale];
  const confirmed = async (page: Page) => {
    await expect(page).toHaveURL(/\/orders\/[^/]+\/[^/?]+\?placed=1$/, { timeout: 30_000 });
    await expect(page.getByRole("heading", { level: 1, name: t.thanks })).toBeVisible();
  };

  /** From checkout's ways to pay to the confirmation, to pay on delivery. */
  const placeWithCash = async (page: Page) => {
    // "Cash on delivery": paying online comes first and picked (feature 004); the arrow key moves
    // to cash in both languages.
    await tabTo(page, page.getByRole("main").getByRole("radio", { checked: true }));
    await page.keyboard.press("ArrowDown");
    await expect(cashOnDelivery(page, locale)).toBeChecked();

    // "Place order": the confirmation.
    await tabTo(page, page.getByRole("button", { name: t.place, exact: true }));
    await page.keyboard.press("Enter");
    await confirmed(page);
  };

  test(`buys a sofa with the keyboard alone (${locale})`, async ({ browser }) => {
    const { context, page } = await shopper(browser);
    await page.goto(`/${locale}/products/nile-sofa`);
    await toThePayment(page, locale);
    await placeWithCash(page);
    await context.close();
  });

  test(`buys a sofa from the homepage with the notice open (${locale})`, async ({ browser }) => {
    const site = await startStorefront(3213, setting("MEDUSA_BACKEND_URL"), {
      GA_MEASUREMENT_ID: "G-TEST12345",
      META_PIXEL_ID: "1234567890123456",
    });
    try {
      // A phone's width, where the notice covers the most.
      const context = await browser.newContext({
        baseURL: site.url,
        extraHTTPHeaders: ownAddress(),
        viewport: { width: 375, height: 812 },
      });
      const page = await context.newPage();
      const notice = page.getByRole("region", { name: t.cookies });
      await page.goto(`/${locale}`);
      await expect(notice).toBeVisible();

      // Every stop on the way down the homepage can be seen, past the notice's own buttons.
      const sofa = page.getByRole("main").locator(`a[href="/${locale}/products/nile-sofa"]`);
      const hidden: string[] = [];
      for (let presses = 0; presses < 300; presses += 1) {
        await page.keyboard.press("Tab");
        if (!(await focusIsSeen(page))) {
          // The page may still be sliding to it.
          await page.waitForTimeout(600);
          if (!(await focusIsSeen(page))) hidden.push(await page.locator(":focus").innerText());
        }
        if (await sofa.evaluate((element) => element === document.activeElement)) break;
      }
      await expect(sofa).toBeFocused();
      expect(hidden).toEqual([]);
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(new RegExp(`/${locale}/products/nile-sofa$`));

      await toThePayment(page, locale);
      await expect(notice).toBeVisible();
      await placeWithCash(page);
      await context.close();
    } finally {
      site.process.kill();
    }
  });

  test(`buys a sofa and pays online with the keyboard alone (${locale})`, async ({ browser }) => {
    const { context, page } = await shopper(browser);
    await page.goto(`/${locale}/products/nile-sofa`);
    await toThePayment(page, locale);
    // "Pay online" is picked already: Tab stops on it, then on "Place order and pay".
    await tabTo(page, page.getByRole("main").getByRole("radio", { checked: true }));
    await expect(cashOnDelivery(page, locale)).not.toBeChecked();
    await tabTo(page, page.getByRole("button", { name: t.placePay, exact: true }));
    await page.keyboard.press("Enter");
    await payOnPaymob(page, "EGP 69,500");
    await confirmed(page);
    await context.close();
  });

  test(`pays what the team asked for with the keyboard alone (${locale})`, async ({ browser }) => {
    const { context, page } = await shopper(browser);
    const { variant } = await nileSofa(admin);
    const order = await placeSofa(page, admin, variant, locale, "keyspay");
    await page.goto(await askFor(admin, order, 20_850));
    await tabTo(page, page.getByRole("button", { name: t.pay, exact: true }));
    await page.keyboard.press("Enter");
    await payOnPaymob(page, "EGP 20,850");
    await expect(page.getByRole("heading", { level: 1, name: t.paid })).toBeVisible({
      timeout: 30_000,
    });
    await tabTo(page, page.getByRole("link", { name: t.viewOrder }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${order.path}$`));
    await context.close();
  });

  test(`books a consultation with the keyboard alone (${locale})`, async ({ browser }) => {
    const { context, page } = await shopper(browser);
    await page.goto(`/${locale}`);
    const book = page.getByRole("button", { name: t.book });
    await tabTo(page, book, 300);
    await page.keyboard.press("Enter");

    // The drawer: the arrow keys move each choice, and Tab goes from one to the next.
    const drawer = page.getByRole("dialog", { name: t.book });
    await expect(drawer.locator("input[name='day']")).toHaveCount(14);
    for (const choice of ["place", "plan", "day", "time"]) {
      const chosen = drawer.locator(`input[name='${choice}']:checked`);
      const before = await chosen.inputValue();
      await tabTo(page, chosen);
      await page.keyboard.press("ArrowDown");
      await expect(chosen).not.toHaveValue(before);
    }
    for (const [label, text] of [
      [t.name, "Mona Hassan"],
      [t.mobile, MOBILE],
      [t.note, "A long wall"],
    ] as const) {
      await tabTo(page, drawer.getByLabel(label));
      await page.keyboard.type(text);
    }
    await tabTo(page, drawer.getByRole("button", { name: t.submit }));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog", { name: t.booked })).toBeVisible();
    await expect(page.getByRole("heading", { name: t.booked })).toBeFocused();

    // Closed, the page goes on from the button that opened it.
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(book).toBeFocused();
    await context.close();
  });

  test(`asks to return a piece with the keyboard alone (${locale})`, async ({ browser }) => {
    const { context, page } = await shopper(browser);
    await addToBag(page, locale, [await onlyVariant(admin, "rosetta-glasses")]);
    const order = await placeBag(page, admin, locale, "keysreturn", 2_700);
    await markDelivered(admin, order.id, 2_700);
    await page.goto(order.path);
    await tabTo(page, page.getByRole("link", { name: t.ask }));
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { level: 1, name: t.ask })).toBeVisible();

    await tabTo(page, page.getByRole("checkbox", { name: t.glasses }));
    await page.keyboard.press("Space");
    const why = page.getByRole("combobox", { name: t.why });
    await tabTo(page, why);
    await page.keyboard.press("ArrowDown");
    await expect(why.locator("option:checked")).toHaveText(t.changedMind);
    await tabTo(page, page.getByRole("main").getByRole("radio", { checked: true }));
    await page.keyboard.press("ArrowDown");
    await expect(page.getByRole("radio", { name: t.showroom })).toBeChecked();
    await tabTo(page, page.getByRole("textbox", { name: t.explanation }));
    await page.keyboard.type("Too small");
    // What comes back is read before it is sent.
    await expect(page.getByRole("complementary")).toContainText(t.back.join(""));
    await tabTo(page, page.getByRole("button", { name: t.send }));
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(new RegExp(`${order.path}#returns$`));
    await expect(page.locator("#returns")).toContainText(t.asked);
    await context.close();
  });
}
