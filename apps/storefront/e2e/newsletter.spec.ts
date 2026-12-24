import { type Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test, widths } from "./fixtures";
import { oneEmailAbout, textOf } from "./mailpit";

// T132, US8, FR-038 to FR-040, quickstart Phase 6 step 1, in both languages (Adel's picks A,
// 24 Dec 2026): signing up from the footer thanks and sends one welcome in the page's language;
// signing up again thanks the same and sends nothing; the welcome's unsubscribe link takes the
// address off the list as the page opens; the owner's list and CSV say so. Reads the emails in
// Mailpit (MAILPIT_URL) and the list through the Admin API as the owner.
test.describe.configure({ mode: "serial", timeout: 120_000 });

const words = {
  en: {
    email: "Email address",
    subscribe: "Subscribe",
    thanks: "Thank you. We'll write to you when there's something new.",
    subject: "Welcome to Casamia",
    done: "You're unsubscribed",
    gone: (email: string) =>
      `${email} won't receive our newsletter any more. You can sign up again at the foot of any page.`,
    back: "Back to the shop",
    bad: "This link doesn't work",
  },
  ar: {
    email: "البريد الإلكتروني",
    subscribe: "اشترك",
    thanks: "شكرًا لك. سنراسلك حين يكون لدينا جديد.",
    subject: "أهلًا بك في كازاميا",
    done: "تم إلغاء اشتراكك",
    gone: (email: string) =>
      `لن تصل نشرتنا البريدية إلى ${email} بعد الآن. يمكنك الاشتراك مرة أخرى من أسفل أي صفحة.`,
    back: "العودة إلى المتجر",
    bad: "هذا الرابط لا يعمل",
  },
} as const;

interface Signup {
  email: string;
  locale: string;
  unsubscribedAt: string | null;
}

let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
});

test.afterAll(async () => {
  await admin.api.dispose();
});

/** Signs `email` up from the footer of the page's home and waits for the thank-you. */
async function signUp(page: Page, locale: Locale, email: string) {
  const t = words[locale];
  await page.goto(`/${locale}`);
  const footer = page.getByRole("contentinfo");
  await footer.getByLabel(t.email).fill(email);
  await footer.getByRole("button", { name: t.subscribe }).click();
  await expect(footer.getByRole("status")).toHaveText(t.thanks);
}

/** The owner's list's rows for `email` (the newest 100 are enough for a fresh address). */
async function listed(email: string): Promise<Signup[]> {
  const answer = await admin.api.get("/admin/newsletter", {
    ...admin.owner,
    params: { limit: 100 },
  });
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { signups: Signup[] }).signups.filter((s) => s.email === email);
}

async function csv(): Promise<string> {
  const answer = await admin.api.get("/admin/newsletter/export", admin.owner);
  expect(answer.status()).toBe(200);
  expect(answer.headers()["content-type"]).toMatch(/^text\/csv/);
  return answer.text();
}

for (const locale of ["ar", "en"] as const) {
  test(`signs up from the footer, is welcomed once, and unsubscribes from the email (${locale})`, async ({
    browser,
    playwright,
  }) => {
    // An address of its own: the shop takes 10 sign-ups an hour from one address.
    const { context, page } = await shopper(browser);
    const t = words[locale];
    const email = `mona+news${locale}${String(Date.now())}@example.com`;
    const started = new Date();
    const mail = await playwright.request.newContext();

    await signUp(page, locale, email);
    const welcome = await oneEmailAbout(mail, t.subject, { since: started, to: email });
    // Again: the same thank-you, one entry, no second welcome.
    await signUp(page, locale, email);
    expect(await listed(email)).toEqual([
      expect.objectContaining({ email, locale, unsubscribedAt: null }),
    ]);
    expect(await csv()).toContain(`${email},${locale},`);
    await new Promise((resolve) => setTimeout(resolve, 3_000));
    await oneEmailAbout(mail, t.subject, { since: started, to: email, timeout: 5_000 });

    // The welcome's unsubscribe link: the page takes the address off the list as it opens.
    const link = /https?:\/\/\S+\/newsletter\/unsubscribe\?\S+/.exec(
      await textOf(mail, welcome),
    )?.[0];
    expect(link, "the unsubscribe link").toBeDefined();
    const url = new URL(link as string);
    expect(url.pathname).toBe(`/${locale}/newsletter/unsubscribe`);
    await page.goto(`${url.pathname}${url.search}`);
    await expect(page.getByRole("heading", { level: 1, name: t.done })).toBeVisible();
    // The address is kept left to right inside the sentence (U+2066 … U+2069).
    await expect(page.getByRole("main").getByRole("status")).toHaveText(
      t.gone(`\u2066${email}\u2069`),
    );
    await expect(page.getByRole("link", { name: t.back })).toHaveAttribute("href", `/${locale}`);
    expect(await listed(email)).toEqual([
      expect.objectContaining({ email, unsubscribedAt: expect.any(String) }),
    ]);
    expect(await csv()).not.toContain(email);
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 });
      expect(await seriousA11yIssues(page), `the unsubscribe page at ${String(width)} px`).toEqual(
        [],
      );
    }

    // Opened again, it confirms again; a cut link doesn't work.
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: t.done })).toBeVisible();
    await page.goto(`${url.pathname}?e=${encodeURIComponent(email)}`);
    await expect(page.getByRole("heading", { level: 1, name: t.bad })).toBeVisible();
    await mail.dispose();
    await context.close();
  });
}
