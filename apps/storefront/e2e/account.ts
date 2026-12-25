// What the account and wishlist tests share (feature 003, US6, US7): a shopper's own browser, and
// signing in with the link Mailpit received. Each shopper gets an internet address of their own
// (TEST-NET-2, as a proxy forwards it), as real shoppers do: the shop counts sign-in links and
// orders per address, and these tests ask for more than one person would in an hour.
import type { APIRequestContext, Browser, Page } from "@playwright/test";
import { expect, type Locale } from "./fixtures";
import { oneEmailAbout, textOf } from "./mailpit";

export const BASE_URL = "http://localhost:3200";

/** The header that gives a browser an internet address of its own. */
export const ownAddress = () => ({
  "x-forwarded-for": `198.51.100.${String(1 + Math.floor(Math.random() * 254))}`,
});

/** A new browser for one shopper, with an address of its own. */
export async function shopper(browser: Browser) {
  const context = await browser.newContext({
    baseURL: BASE_URL,
    extraHTTPHeaders: ownAddress(),
    viewport: { width: 1440, height: 900 },
  });
  return { context, page: await context.newPage() };
}

/** An email of this run, for one test and language. */
export const emailFor = (who: string, locale: Locale, run: string) =>
  `${who}+${locale}${run}@example.com`.toLowerCase();

const words = {
  en: {
    email: "Email",
    send: "Email me a link",
    sent: "Check your email",
    subject: "Your link to sign in to Casamia",
  },
  ar: {
    email: "البريد الإلكتروني",
    send: "أرسل لي الرابط",
    sent: "تفقّد بريدك الإلكتروني",
    subject: "رابط تسجيل الدخول إلى كازاميا",
  },
} as const;

/** The path of the sign-in link Mailpit received for `email` since `since`, in its language. */
export async function linkFor(api: APIRequestContext, locale: Locale, email: string, since: Date) {
  const message = await oneEmailAbout(api, words[locale].subject, {
    since,
    to: email,
    timeout: 60_000,
  });
  const link = /https?:\/\/\S+\/account\/sign-in\/link\?\S+/.exec(await textOf(api, message))?.[0];
  expect(link, `the sign-in link sent to ${email}`).toBeDefined();
  const url = new URL(link as string);
  return `${url.pathname}${url.search}`;
}

/**
 * Asks for a link on the sign-in page the shopper is on, opens it, and waits until the page it
 * leads to is shown. Gives the link, to open it again.
 */
export async function signInHere(
  page: Page,
  api: APIRequestContext,
  locale: Locale,
  email: string,
) {
  const t = words[locale];
  const since = new Date();
  const main = page.getByRole("main");
  await main.getByRole("textbox", { name: t.email, exact: true }).fill(email);
  await main.getByRole("button", { name: t.send }).click();
  await expect(page.getByRole("heading", { level: 1, name: t.sent })).toBeVisible();
  const link = await linkFor(api, locale, email, since);
  await page.goto(link);
  await expect(page).not.toHaveURL(/\/account\/sign-in/);
  return link;
}

/** Signs in from the account page (signed out, it shows the sign-in page). */
export async function signIn(page: Page, api: APIRequestContext, locale: Locale, email: string) {
  await page.goto(`/${locale}/account`);
  await expect(page).toHaveURL(new RegExp(`/${locale}/account/sign-in\\?next=`));
  return signInHere(page, api, locale, email);
}
