import type { APIRequestContext, Locator, Page } from "@playwright/test";
import { shopper } from "./account";
import { type Admin, openAdmin, setting, signIn } from "./admin";
import { expect, type Locale, seriousA11yIssues, test } from "./fixtures";
import { oneEmailAbout, textOf } from "./mailpit";

// Feature 005 T072, US4, FR-022 to FR-027, quickstart Phase 4 steps 1 to 6: a consultation booked in
// the drawer reaches the team's inbox and the Consultations page, is confirmed there with another
// time and an address, and the visitor hears of it by email and WhatsApp in their language; a time
// closes once as many as the Owner set are confirmed for it, also while the drawer is open; what did
// not go through is never thanked for. Two people with one booking open never undo each other's work,
// and a note can be kept about one whose day has passed (the review of 26 Dec 2026). The drawer and the
// page pass axe at 390, 768, 1440 and 2560 px.
test.describe.configure({ mode: "serial", timeout: 180_000 });
test.use({ actionTimeout: 15_000 });

const WIDTHS = [390, 768, 1440, 2560];
const run = String(Date.now()).slice(-7);

const words = {
  en: {
    book: "Book a free consultation",
    name: "Full name",
    mobile: "Mobile",
    email: "Email, optional",
    note: "Anything we should know?",
    submit: "Request appointment",
    home: "In your home",
    thanks: "Thank you, Nour.",
    typed: { name: "Nour Hassan", note: "A long wall" },
    taken:
      "This time has just been taken. Please choose another; everything else you typed is still here.",
    failed:
      "Your request didn't go through. Everything you typed is still here, so please try again, or write to us.",
    whatsApp: "Message us on WhatsApp",
    received: "We've received your consultation request",
    confirmed: "Your consultation is confirmed",
    fivePm: "5 pm",
    full: /, full$/,
  },
  ar: {
    book: "احجز استشارة مجانية",
    name: "الاسم بالكامل",
    mobile: "الموبايل",
    email: "البريد الإلكتروني، اختياري",
    note: "هل هناك ما يجب أن نعرفه؟",
    submit: "اطلب الموعد",
    home: "في بيتك",
    thanks: "شكرًا، نور.",
    typed: { name: "نور حسن", note: "حائط طويل" },
    taken: "حُجز هذا الوقت للتو. من فضلك اختر وقتًا آخر، وكل ما كتبته غير ذلك ما زال هنا.",
    failed: "لم يصلنا طلبك. كل ما كتبته ما زال هنا، حاول مرة أخرى من فضلك أو راسلنا.",
    whatsApp: "راسلنا على واتساب",
    received: "استلمنا طلب استشارتك",
    confirmed: "تم تأكيد موعد استشارتك",
    fivePm: "5 مساءً",
    full: /، محجوز بالكامل$/,
  },
} as const;

interface Consultation {
  id: string;
  version: string;
  name: string;
  mobile: string;
  status: string;
  day: string;
  time: string;
}

const PATH = "/admin/consultations";
let admin: Admin;
let mail: APIRequestContext;
/** How many were held at the same time before, null for a shop that never set it; put back after. */
let before: number | null;
/** Every booking of this run has a mobile of its own, starting so. */
const MOBILE = `011${run}`;

const ask = async <T>(path: string): Promise<T> => {
  const answer = await admin.api.get(path, admin.owner);
  expect(answer.status(), path).toBe(200);
  return (await answer.json()) as T;
};
const post = (path: string, data: object) => admin.api.post(path, { ...admin.owner, data });
const atOnce = async (consultationsAtOnce: number | null) => {
  const saved = await post("/admin/casamia-settings", { consultationsAtOnce });
  expect(saved.status()).toBe(200);
};
/** This run's own, found by their mobiles. */
const ours = async () =>
  (await ask<{ consultations: Consultation[] }>(PATH)).consultations.filter(({ mobile }) =>
    mobile.startsWith(`+2${MOBILE}`),
  );
/** One added by hand as confirmed, for someone who called; its answer. */
const addConfirmed = (day: string, time: string, n: number) =>
  post(PATH, {
    place: "showroom",
    plan: "piece",
    day,
    time,
    name: "Karim Nabil",
    mobile: `${MOBILE}${String(n)}`,
    locale: "en",
    status: "confirmed",
  });

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  mail = await playwright.request.newContext();
  before = (await ask<{ consultationsAtOnce: number | null }>("/admin/casamia-settings"))
    .consultationsAtOnce;
});

test.afterAll(async () => {
  for (const { id, version, status } of await ours()) {
    if (status !== "waiting" && status !== "confirmed") continue;
    await post(`${PATH}/${id}/cancel`, { version });
  }
  await atOnce(before);
  await mail.dispose();
  await admin.api.dispose();
});

/** The day it is in Egypt. */
const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo" }).format(new Date());

/** The last day the site offers with every place free. */
async function freeDay(): Promise<string> {
  const day = (ahead: number) =>
    new Date(Date.now() + ahead * 86_400_000).toISOString().slice(0, 10);
  const { left, atOnce: most } = await ask<{
    left: { day: string; left: number }[];
    atOnce: number;
  }>(`${PATH}?from=${day(2)}&to=${day(13)}`);
  const days = [...new Set(left.map((one) => one.day))].filter((one) =>
    left.filter((slot) => slot.day === one).every((slot) => slot.left === most),
  );
  const free = days.at(-1);
  expect(free, "a day with every place free").toBeDefined();
  return free as string;
}

async function openDrawer(page: Page, locale: Locale) {
  await page.goto(`/${locale}`);
  await page.getByRole("button", { name: words[locale].book }).click();
  const drawer = page.getByRole("dialog", { name: words[locale].book });
  await expect(drawer.locator("input[name='day']")).toHaveCount(14);
  return drawer;
}
const chip = (name: "day" | "time", value: string) => `input[name='${name}'][value='${value}']`;
const input = (drawer: Locator, name: "day" | "time", value: string) =>
  drawer.locator(chip(name, value));
const pick = async (drawer: Locator, name: "day" | "time", value: string) => {
  await drawer.locator(`label:has(${chip(name, value)})`).click();
  await expect(input(drawer, name, value)).toBeChecked();
};

async function fill(drawer: Locator, locale: Locale, mobile: string, email?: string) {
  const t = words[locale];
  await drawer.getByLabel(t.name).fill(t.typed.name);
  await drawer.getByLabel(t.mobile).fill(mobile);
  if (email !== undefined) await drawer.getByLabel(t.email).fill(email);
  await drawer.getByLabel(t.note).fill(t.typed.note);
}
const send = (drawer: Locator, locale: Locale) =>
  drawer.getByRole("button", { name: words[locale].submit }).click();
/** What was typed is all still there. */
async function stillTyped(drawer: Locator, locale: Locale, mobile: string) {
  const t = words[locale];
  await expect(drawer.getByLabel(t.name)).toHaveValue(t.typed.name);
  await expect(drawer.getByLabel(t.mobile)).toHaveValue(mobile);
  await expect(drawer.getByLabel(t.note)).toHaveValue(t.typed.note);
}
const thanked = (page: Page, locale: Locale) =>
  expect(page.getByRole("dialog", { name: words[locale].thanks })).toBeVisible();

/** Axe finds nothing in it and nothing runs off its side, at every width. */
async function passes(page: Page, within: string, what: string) {
  const { width, height } = page.viewportSize() as { width: number; height: number };
  for (const wide of WIDTHS) {
    await page.setViewportSize({ width: wide, height: 900 });
    expect(await seriousA11yIssues(page, within), `${what} at ${String(wide)} px`).toEqual([]);
    const over = await page
      .locator(within)
      .first()
      .evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(over, `${what} at ${String(wide)} px`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width, height });
}
const DIALOG = "[role='dialog']";

const choose = async (team: Page, list: string, option: RegExp) => {
  await team.getByRole("combobox", { name: list }).click();
  await team.getByRole("option", { name: option }).click();
};

for (const [n, locale] of (["en", "ar"] as const).entries()) {
  const t = words[locale];

  test(`a request from the site is confirmed with another time and an address, and everyone hears of it (${locale})`, async ({
    browser,
  }) => {
    const since = new Date();
    const day = await freeDay();
    const mobile = `${MOBILE}${String(n)}`;
    // English with an email, Arabic without.
    const email = locale === "en" ? `nour+${run}@example.com` : undefined;
    const { context, page } = await shopper(browser);
    const drawer = await openDrawer(page, locale);
    await drawer.getByText(t.home, { exact: true }).click();
    await pick(drawer, "day", day);
    await pick(drawer, "time", "13:00");
    await fill(drawer, locale, mobile, email);
    await send(drawer, locale);
    await thanked(page, locale);
    await context.close();

    const about = `New consultation: ${t.typed.name}`;
    const news = await oneEmailAbout(mail, about, { since });
    const text = await textOf(mail, news);
    expect(text).toContain(mobile.slice(-4));
    if (email !== undefined) await oneEmailAbout(mail, t.received, { since, to: email });

    // The team's email opens it on the page.
    const link = new URL(/https?:\/\/\S+\/app\/consultations\?open=\w+/.exec(text)?.[0] as string);
    const { office, team } = await openAdmin(
      browser,
      `${link.pathname.replace(/^\/app/, "")}${link.search}`,
    );
    const panel = team.getByRole("dialog", { name: t.typed.name });
    await expect(panel.getByText(t.typed.note)).toBeVisible();
    await passes(team, DIALOG, `${locale}, one waiting`);
    await choose(team, "Time", /^5 pm/);
    await panel.getByLabel("Their address").fill("Villa 5, Street 12");
    await panel.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(team.getByText("Consultation confirmed")).toBeVisible();

    const whatsApp = new URL(
      (await panel
        .getByRole("link", { name: "Send the confirmation on WhatsApp" })
        .getAttribute("href")) as string,
    );
    expect(`${whatsApp.host}${whatsApp.pathname}`).toBe(`wa.me/2${mobile}`);
    expect(whatsApp.searchParams.get("text")).toContain(t.fivePm);
    expect(whatsApp.searchParams.get("text")).toContain("Villa 5, Street 12");
    expect((await ours()).find((one) => one.mobile === `+2${mobile}`)).toMatchObject({
      status: "confirmed",
      day,
      time: "17:00",
    });
    if (email !== undefined) {
      const told = await oneEmailAbout(mail, t.confirmed, { since, to: email });
      expect(told.Subject).toContain(t.fivePm);
      expect(await textOf(mail, told)).toContain("Villa 5, Street 12");
    }
    await office.close();
  });

  test(`a time closes when as many as the Owner set are confirmed, also under the visitor's hands (${locale})`, async ({
    browser,
  }) => {
    const day = await freeDay();
    const mobile = `${MOBILE}${String(2 + n)}`;
    await atOnce(1);
    expect((await addConfirmed(day, "15:00", 4 + 2 * n)).status()).toBe(201);
    const { context, page } = await shopper(browser);

    // One at the same time: it is full, and can't be picked.
    let drawer = await openDrawer(page, locale);
    await pick(drawer, "day", day);
    await expect(input(drawer, "time", "15:00")).toBeDisabled();
    await expect(input(drawer, "time", "15:00")).toHaveAccessibleName(t.full);
    await expect(input(drawer, "time", "15:00")).not.toBeChecked();
    await passes(page, DIALOG, `${locale}, a full time`);

    // Two: open again, until a second is confirmed while the drawer is open.
    await atOnce(2);
    drawer = await openDrawer(page, locale);
    await pick(drawer, "day", day);
    await pick(drawer, "time", "15:00");
    await fill(drawer, locale, mobile);
    expect((await addConfirmed(day, "15:00", 5 + 2 * n)).status()).toBe(201);
    await send(drawer, locale);
    await expect(drawer.getByText(t.taken)).toBeFocused();
    await stillTyped(drawer, locale, mobile);
    await expect(input(drawer, "time", "15:00")).toBeDisabled();
    await passes(page, DIALOG, `${locale}, just taken`);
    await pick(drawer, "time", "19:00");
    await send(drawer, locale);
    await thanked(page, locale);
    await passes(page, DIALOG, `${locale}, the thank-you`);
    expect((await ours()).filter((one) => one.mobile === `+2${mobile}`)).toMatchObject([
      { status: "waiting", day, time: "19:00" },
    ]);
    await context.close();
  });

  test(`a request that can't be sent is not thanked for, and WhatsApp is offered (${locale})`, async ({
    browser,
  }) => {
    const mobile = `${MOBILE}${String(8 + n)}`;
    const { context, page } = await shopper(browser);
    const drawer = await openDrawer(page, locale);
    await fill(drawer, locale, mobile);
    await context.setOffline(true);
    await send(drawer, locale);
    await expect(drawer.getByRole("alert")).toContainText(t.failed);
    await expect(page.getByRole("dialog", { name: t.thanks })).toBeHidden();
    await stillTyped(drawer, locale, mobile);
    await context.setOffline(false);
    const link = drawer.getByRole("link", { name: t.whatsApp });
    await expect(link).toHaveAttribute("href", /^https:\/\/wa\.me\/\d+\?text=/);
    await passes(page, DIALOG, `${locale}, not sent`);
    expect((await ours()).filter((one) => one.mobile === `+2${mobile}`)).toEqual([]);
    // Once more, with the connection back: it goes through, once.
    await send(drawer, locale);
    await thanked(page, locale);
    expect((await ours()).filter((one) => one.mobile === `+2${mobile}`)).toHaveLength(1);
    await context.close();
  });
}

test("two confirmed at the same moment for one place: one is, one is not", async () => {
  await atOnce(1);
  const day = await freeDay();
  const answers = await Promise.all([addConfirmed(day, "11:00", 0), addConfirmed(day, "11:00", 1)]);
  expect(answers.map((answer) => answer.status()).sort()).toEqual([201, 409]);
});

test("two people with one booking open: the second sees what the first changed, and both are kept", async ({
  browser,
}) => {
  await atOnce(1);
  const day = await freeDay();
  const added = await addConfirmed(day, "13:00", 6);
  expect(added.status()).toBe(201);
  const { consultation } = (await added.json()) as { consultation: Consultation };
  const open = async () => {
    const { office, team } = await openAdmin(browser, `/consultations?open=${consultation.id}`);
    const panel = team.getByRole("dialog", { name: "Karim Nabil" });
    await expect(panel.getByText("Confirmed", { exact: true })).toBeVisible();
    return { office, team, panel };
  };
  const [first, second] = [await open(), await open()];

  await choose(first.team, "Time", /^5 pm/);
  await first.panel.getByLabel("The showroom's address").fill("Villa 5, Street 12");
  await first.panel.getByRole("button", { name: "Save" }).click();
  await expect(first.team.getByText("Saved")).toBeVisible();

  const { team, panel } = second;
  await panel.getByLabel("Note for the team").fill("Likes oak");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(panel.getByRole("alert")).toBeFocused();
  await expect(panel.getByRole("alert")).toContainText("Someone else changed this consultation");
  await expect(team.getByRole("combobox", { name: "Time" })).toContainText("5 pm");
  await expect(panel.getByLabel("The showroom's address")).toHaveValue("Villa 5, Street 12");
  await expect(panel.getByLabel("Note for the team")).toHaveValue("Likes oak");
  await passes(team, DIALOG, "changed meanwhile");
  const theirs = async () => (await ours()).find(({ id }) => id === consultation.id);
  expect(await theirs()).toMatchObject({ time: "17:00", teamNote: null });

  await panel.getByRole("button", { name: "Save" }).click();
  await expect(team.getByText("Saved")).toBeVisible();
  await expect(panel.getByRole("alert")).toBeHidden();
  expect(await theirs()).toMatchObject({
    time: "17:00",
    where: "Villa 5, Street 12",
    teamNote: "Likes oak",
  });
  await first.office.close();
  await second.office.close();
});

test("a note is kept about one whose day has passed", async ({ browser }) => {
  await atOnce(20);
  const added = await addConfirmed(today(), "11:00", 8);
  expect(added.status()).toBe(201);
  const { consultation } = (await added.json()) as { consultation: Consultation };
  const { office, team } = await openAdmin(browser, "/consultations");
  // Two days later, by the computer's clock.
  await team.clock.setFixedTime(Date.now() + 2 * 86_400_000);
  await team.goto(`${setting("MEDUSA_BACKEND_URL")}/app/consultations?open=${consultation.id}`);
  const panel = team.getByRole("dialog", { name: "Karim Nabil" });
  await expect(panel.getByText("Was it held?")).toBeVisible();
  await panel.getByLabel("Note for the team").fill("Came with two samples");
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(team.getByText("Saved")).toBeVisible();
  expect((await ours()).find(({ id }) => id === consultation.id)).toMatchObject({
    day: today(),
    status: "confirmed",
    teamNote: "Came with two samples",
  });
  await office.close();
});

test("the team adds one by hand, moves it, sees it in the week and the month, cancels and finishes", async ({
  browser,
}) => {
  await atOnce(1);
  const day = await freeDay();
  const { office, team } = await openAdmin(browser, "/consultations");
  await expect(team.getByRole("heading", { name: /^Waiting for a call/ })).toBeVisible();
  await expect(team.getByText(/once 1 is confirmed for it/)).toBeVisible();
  await passes(team, "main", "the list");

  // For someone who called: an address and a video call's link are typed at the same place.
  await team.getByRole("button", { name: "Add by hand" }).click();
  const form = team.getByRole("dialog", { name: "Add a consultation" });
  await form.getByLabel("Name").fill(`Laila ${run}`);
  await form.getByLabel("Mobile").fill(`${MOBILE}9`);
  await form.getByLabel("Day").fill(day);
  await choose(team, "Time", /^1 pm · 1 left$/);
  await passes(team, DIALOG, "by hand");
  await form.getByRole("button", { name: "Add", exact: true }).click();
  const panel = team.getByRole("dialog", { name: `Laila ${run}` });
  await expect(panel.getByText("Confirmed", { exact: true })).toBeVisible();
  await choose(team, "Time", /^7 pm · 1 left$/);
  await panel.getByRole("button", { name: "Save" }).click();
  await expect(team.getByText("Saved")).toBeVisible();
  await team.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await team.getByRole("tab", { name: "Month" }).click();
  await expect(
    team.getByRole("button", { name: /consultations?, \d+ left$/ }).first(),
  ).toBeVisible();
  // The day may be in the next month.
  const month = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  if (!(await team.getByRole("heading", { name: month.format(new Date(day)) }).isVisible())) {
    await team.getByRole("button", { name: "The next month" }).click();
  }
  await expect(team.getByRole("heading", { name: month.format(new Date(day)) })).toBeVisible();
  const longDay = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const cell = team.getByRole("button", {
    name: new RegExp(` ${longDay.format(new Date(day))}, 1 consultation, 4 left$`),
  });
  await expect(cell).toBeVisible();
  await passes(team, "main", "the month");
  await cell.click();
  const booked = team.getByRole("button", { name: new RegExp(`Laila ${run}`) });
  await expect(booked).toBeVisible();
  await expect(booked.locator("..")).toContainText(/7 pm\s*Full/);
  await passes(team, "main", "the week");

  // Closed and opened again at once, while the panel is still sliding away: it stays open.
  await booked.click();
  await expect(panel).toBeVisible();
  await team.keyboard.press("Escape");
  await booked.click();
  await panel.getByRole("button", { name: "Cancel consultation" }).click();
  const sure = team.getByRole("alertdialog", { name: `Cancel Laila ${run}'s consultation?` });
  await sure.getByRole("button", { name: "Cancel consultation" }).click();
  await expect(panel.getByText("Cancelled", { exact: true })).toBeVisible();
  await team.keyboard.press("Escape");
  await expect(booked).toBeHidden();

  // One held today is marked as done.
  await atOnce(20);
  const kept = await addConfirmed(today(), "19:00", 7);
  expect(kept.status()).toBe(201);
  const { consultation } = (await kept.json()) as { consultation: Consultation };
  await team.goto(`${setting("MEDUSA_BACKEND_URL")}/app/consultations?open=${consultation.id}`);
  const held = team.getByRole("dialog", { name: "Karim Nabil" });
  await held.getByRole("button", { name: "Mark as done" }).click();
  await expect(held.getByText("Done", { exact: true })).toBeVisible();
  await team.keyboard.press("Escape");
  await team.getByRole("button", { name: "Show done and cancelled" }).click();
  await expect(
    team
      .getByRole("region", { name: "Done and cancelled, the last 30 days" })
      .getByRole("button", { name: new RegExp(`Laila ${run}`) }),
  ).toBeVisible();
  await office.close();
});
