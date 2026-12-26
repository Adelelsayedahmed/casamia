import type { Page } from "@playwright/test";
import { type Admin, openAdmin, setting, signIn } from "./admin";
import { expect, fits, seriousA11yIssues, test } from "./fixtures";
import { backendLink, type Storefront, startStorefront } from "./storefront";

// T089 (feature 005, US5, quickstart Phase 5, FR-028 to FR-032): the Owner changes the homepage on
// the admin's "Homepage content" page. The sale's photo, title, last day and the top bar's line show
// in both languages; a missing Arabic name or a link to no page is named and nothing is saved; what
// is optional can be empty; two people at once never undo each other; and with the backend stopped
// the site keeps its last copy, or starts with the words it began with, without the sale. That
// nothing changes before the first save is the approved pictures' own test (home-part1.spec.ts and
// home-part2.spec.ts, which run before this one). Everything is put back after.
test.describe.configure({ mode: "serial", timeout: 180_000 });

const run = Date.now().toString(36);
const SALE = {
  title: { en: `Spring sale ${run}`, ar: `تخفيضات الربيع ${run}` },
  // The last day of next year, so the test's sale is on whenever it runs.
  endDate: `${String(new Date().getFullYear() + 1)}-12-31`,
  day: { en: "31 December", ar: "31 ديسمبر" },
  line: { en: `Up to a third off ${run}`, ar: `خصم حتى الثلث ${run}` },
};
const PHOTO = "public/img/v4-hero1.jpg";

interface SavedPart {
  part: string;
  value: unknown;
  version: number;
}
let admin: Admin;
let started: SavedPart[];
let link: Awaited<ReturnType<typeof backendLink>>;
let storefront: Storefront;
let restarted: Storefront | undefined;
const uploads: string[] = [];

const parts = async () =>
  (
    (await (await admin.api.get("/admin/site-content", admin.owner)).json()) as {
      parts: SavedPart[];
    }
  ).parts;
const partOf = async (part: string) =>
  (await parts()).find((one) => one.part === part) as SavedPart;

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
  started = await parts();
  link = await backendLink(setting("MEDUSA_BACKEND_URL"));
  storefront = await startStorefront(3207, link.url);
});

test.afterAll(async () => {
  storefront.process.kill();
  restarted?.process.kill();
  await link.stop();
  // Each part as it was, even when a test failed half-way.
  for (const { part, value } of started) {
    const now = await partOf(part);
    if (JSON.stringify(now.value) === JSON.stringify(value)) continue;
    const answer = await admin.api.post(`/admin/site-content/${part}`, {
      ...admin.owner,
      data: { value, version: now.version },
    });
    expect(answer.status(), part).toBe(200);
  }
  for (const id of uploads) await admin.api.delete(`/admin/uploads/${id}`, admin.owner);
  await admin.api.dispose();
});

/** The content page, with a part's window open. */
async function edit(team: Page, name: string) {
  await team.getByRole("button", { name: `Edit ${name}` }).click();
  const part = team.getByRole("dialog", { name });
  await expect(part).toBeVisible();
  return part;
}
const save = async (part: Awaited<ReturnType<typeof edit>>) => {
  await part.getByRole("button", { name: "Save", exact: true }).click();
  await expect(part).toBeHidden();
};
const bothIn = async (
  part: Awaited<ReturnType<typeof edit>>,
  label: string,
  { en, ar }: { en: string; ar: string },
) => {
  await part.getByRole("textbox", { name: `${label}, English`, exact: true }).fill(en);
  await part.getByRole("textbox", { name: `${label}, Arabic`, exact: true }).fill(ar);
};
/** Opens the page again until `check` passes: the storefront reads the backend every 2 s. */
const soon = async (page: Page, url: string, check: () => Promise<void>) => {
  await expect(async () => {
    await page.goto(url);
    await check();
  }).toPass({ timeout: 20_000 });
};
/** The sale on the homepage, with this test's words and photo. */
async function showsTheSale(page: Page, url: string, locale: "en" | "ar") {
  const sale = page.locator("[data-section='sale']");
  await soon(page, `${url}/${locale}`, async () => {
    await expect(sale).toContainText(SALE.title[locale], { timeout: 1_000 });
    // Saved after the sale: the storefront may have read the one without the other.
    await expect(page.getByText(SALE.line[locale])).toBeAttached({ timeout: 1_000 });
  });
  await expect(sale).toContainText(SALE.day[locale]);
  await expect(sale.locator("img[src*='homepage-sale']").first()).toBeAttached();
}

test("the Owner changes the sale and the top bar, and the site shows them in both languages", async ({
  browser,
  page,
}) => {
  const { office, team } = await openAdmin(browser, "/homepage-content");
  await expect(team.getByRole("heading", { name: "Homepage content", level: 1 })).toBeVisible();
  expect(await seriousA11yIssues(team)).toEqual([]);

  const sale = await edit(team, "Sale");
  await bothIn(sale, "Title", SALE.title);
  await sale.getByLabel("Last day (optional)").fill(SALE.endDate);
  const first = sale.getByRole("group", { name: "Photo 1" });
  await first.locator("input[type='file']").setInputFiles(PHOTO);
  const uploaded = first.locator("img[src*='homepage-sale']").first();
  await expect(uploaded).toBeVisible();
  uploads.push(((await uploaded.getAttribute("src")) as string).split("/").at(-1) as string);
  // What must stay in view: moved with the keyboard, four steps across.
  await first.getByRole("button", { name: /^Point of focus/ }).focus();
  for (let step = 0; step < 4; step++) await team.keyboard.press("ArrowRight");
  await expect(first.getByRole("button", { name: /70% across, 50% down/ })).toBeFocused();
  expect(await seriousA11yIssues(team)).toEqual([]);
  await save(sale);
  await expect(team.getByText("Sale is saved. The site shows it within 5 minutes.")).toBeVisible();

  const bar = await edit(team, "Top bar");
  await bothIn(bar, "Sale line", SALE.line);
  await save(bar);
  await office.close();

  for (const locale of ["en", "ar"] as const) await showsTheSale(page, storefront.url, locale);
  await expect(page.locator("[data-section='sale'] img[src*='homepage-sale']").first()).toHaveCSS(
    "object-position",
    "70% 50%",
  );
});

test("what is missing is named beside its field, a link to no page too, and nothing is saved", async ({
  browser,
}) => {
  const { office, team } = await openAdmin(browser, "/homepage-content");
  const before = await partOf("header_links");
  const links = await edit(team, "Links in the menu");
  const second = links.getByRole("group", { name: "Link 2" });
  const arabic = second.getByRole("textbox", { name: "Name, Arabic" });
  const name = await arabic.inputValue();
  await arabic.fill("");
  await links.getByRole("button", { name: "Save", exact: true }).click();
  await expect(second.getByText("Link 2: the Arabic name is missing")).toBeVisible();
  await expect(arabic).toBeFocused();
  expect(await seriousA11yIssues(team)).toEqual([]);

  await arabic.fill(name);
  const first = links.getByRole("group", { name: "Link 1" });
  await first.getByRole("textbox", { name: "Link" }).fill("/no-such-page");
  await links.getByRole("button", { name: "Save", exact: true }).click();
  await expect(first.getByText("Link 1: “/no-such-page” doesn't open on the site")).toBeVisible();

  // A page of the shop, copied from the browser, is one.
  await first.getByRole("textbox", { name: "Link" }).fill("/looks");
  await save(links);
  const after = await partOf("header_links");
  expect(after.version).toBe(before.version + 1);
  expect((after.value as { href: string }[])[0]?.href).toBe("/looks");
  await office.close();
});

test("without what is optional, the page around it still looks right", async ({ page }) => {
  // The address and the hours, the Instagram account, the number, the lines and links: all empty.
  const empty: [string, unknown][] = [
    ["showroom", { ...((await partOf("showroom")).value as object), address: null, hours: null }],
    ["contact", { whatsapp: "", instagram: "" }],
    ["top_bar", { saleLine: null, lines: [] }],
    ["header_links", []],
    ["more_links", []],
    ["payment_badges", []],
    ["sale", null],
  ];
  const kept = await Promise.all(empty.map(([part]) => partOf(part)));
  const put = async (part: string, value: unknown) => {
    const { version } = await partOf(part);
    const answer = await admin.api.post(`/admin/site-content/${part}`, {
      ...admin.owner,
      data: { value, version },
    });
    expect(answer.status(), part).toBe(200);
  };
  for (const [part, value] of empty) await put(part, value);
  for (const locale of ["en", "ar"] as const) {
    await soon(page, `${storefront.url}/${locale}`, async () => {
      await expect(page.locator("[data-section='hero']")).toBeVisible({ timeout: 1_000 });
      await expect(page.locator("[data-section='sale']")).toHaveCount(0, { timeout: 1_000 });
      await expect(page.locator("a[href*='wa.me']")).toHaveCount(0, { timeout: 1_000 });
      await expect(page.locator("[data-section='showroom'] dl")).toHaveCount(0, { timeout: 1_000 });
    });
    await fits(page, `the homepage without its optional parts (${locale})`);
  }
  // The sale of the first test is back for the ones after.
  for (const { part, value } of kept) await put(part, value);
});

test("the second of two people to save is told, and nothing is undone", async ({ browser }) => {
  const one = await openAdmin(browser, "/homepage-content");
  const two = await openAdmin(browser, "/homepage-content");
  const [first, second] = [await edit(one.team, "Designer"), await edit(two.team, "Designer")];
  await bothIn(first, "Quote", { en: "First", ar: "الأول" });
  await save(first);

  await bothIn(second, "Quote", { en: "Second", ar: "الثاني" });
  await second.getByRole("button", { name: "Save", exact: true }).click();
  await expect(second.getByRole("alert")).toContainText("while you had it open");
  expect(await seriousA11yIssues(two.team)).toEqual([]);
  expect((await partOf("designer")).value).toMatchObject({ quote: { en: "First" } });
  await second.getByRole("button", { name: "Open the new version" }).click();
  await expect(second.getByRole("textbox", { name: "Quote, English", exact: true })).toHaveValue(
    "First",
  );
  await second.getByRole("textbox", { name: "Quote, English", exact: true }).fill("Both");
  await save(second);
  expect((await partOf("designer")).value).toMatchObject({ quote: { en: "Both", ar: "الأول" } });
  await one.office.close();
  await two.office.close();
});

test("with the backend stopped the homepage stays, and a site started then has no sale", async ({
  page,
}) => {
  for (const locale of ["en", "ar"] as const) await showsTheSale(page, storefront.url, locale);
  await link.stop();
  // Read again meanwhile, without an answer.
  await expect
    .poll(() => storefront.errors(), { timeout: 20_000 })
    .toContain("The homepage's content could not be read from the backend");
  for (const locale of ["en", "ar"] as const) await showsTheSale(page, storefront.url, locale);

  restarted = await startStorefront(3208, link.url);
  const words = { en: "for the way you live.", ar: "لطريقة حياتك." };
  for (const locale of ["en", "ar"] as const) {
    await page.goto(`${restarted.url}/${locale}`);
    await expect(page.locator("[data-section='hero']")).toContainText(words[locale]);
    await expect(page.locator("[data-section='sale']")).toHaveCount(0);
    await expect(page.getByText(SALE.line[locale])).toHaveCount(0);
    expect(await seriousA11yIssues(page)).toEqual([]);
  }
});
