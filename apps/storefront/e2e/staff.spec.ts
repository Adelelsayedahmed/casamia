import { type Browser, type Page } from "@playwright/test";
import { type Admin, openAdmin, setting, signIn } from "./admin";
import { expect, seriousA11yIssues, test } from "./fixtures";
import { emailsTo, textOf } from "./mailpit";

// T015 (feature 005, US3, quickstart Phase 1): in the admin's own pages, the Owner adds Salma as
// Sales and Hany as Workshop; each opens their invitation from Mailpit, chooses a password and sees
// only what their role may, also when a page's address is typed by hand. A role changed or an
// account switched off counts from their next page; five wrong passwords pause signing in, and a
// new password by email opens it at once.
test.describe.configure({ mode: "serial", timeout: 180_000 });

const run = Date.now().toString(36);
const SALMA = { name: "Salma", email: `salma+${run}@example.com`, password: "Salma-Password-1" };
const HANY = { name: "Hany", email: `hany+${run}@example.com`, password: "Hany-Password-1" };
type Person = typeof SALMA;

/** Pages of the dashboard: what Sales work with, what the shop is set up with, and the settings. */
const SALES_PAGES = [
  "/orders",
  "/products",
  "/inventory",
  "/customers",
  "/consultations",
  "/reviews",
];
const SHOP_PAGES = [
  "/collections",
  "/categories",
  "/reservations",
  "/customer-groups",
  "/promotions",
  "/campaigns",
  "/price-lists",
  "/codes-and-offers",
  "/custom-size-rules",
  "/delivery-fees",
  "/homepage-content",
  "/looks",
  "/newsletter",
  "/shop-order",
];
const OWNER_PAGES = [
  "/settings/store",
  "/settings/users",
  "/settings/regions",
  "/settings/tax-regions",
  "/settings/locations",
  "/settings/sales-channels",
  "/settings/refund-reasons",
  "/settings/secret-api-keys",
];

const app = (path: string) => `${setting("MEDUSA_BACKEND_URL")}/app${path}`;
let admin: Admin;

test.beforeAll(async ({ playwright }) => {
  admin = await signIn(playwright);
});

test.afterAll(async () => {
  // Nobody made here can sign in after.
  const { people } = (await (await admin.api.get("/admin/team", admin.owner)).json()) as {
    people: { id: string; email: string; status: string }[];
  };
  for (const { id, email } of people) {
    if (![SALMA.email, HANY.email].includes(email)) continue;
    await admin.api.post(`/admin/team/${id}`, { ...admin.owner, data: { status: "off" } });
  }
  await admin.api.dispose();
});

/** A browser of someone else's, as the proxy in front of the admin says in production. */
async function browserOf(browser: Browser) {
  const office = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    extraHTTPHeaders: { "x-forwarded-proto": "https" },
  });
  return { office, page: await office.newPage() };
}

/** The newest link to this page of the dashboard, of the emails to this address. */
async function linkIn(email: string, page: "invite" | "reset-password") {
  let links: string[] = [];
  await expect
    .poll(
      async () => {
        const texts = await Promise.all(
          (await emailsTo(admin.api, email)).map((sent) => textOf(admin.api, sent)),
        );
        links = texts.flatMap(
          (text) => new RegExp(`https?://\\S+/app/${page}\\?token=[\\w.%-]+`).exec(text) ?? [],
        );
        return links.length;
      },
      { timeout: 60_000 },
    )
    .toBeGreaterThan(0);
  const link = new URL(links[0] as string);
  return `${link.pathname.replace(/^\/app/, "")}${link.search}`;
}

async function enter(page: Page, { email, password }: Pick<Person, "email" | "password">) {
  await page.goto(app("/login"));
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Continue with Email" }).click();
}

async function accept(page: Page, person: Person, link: string) {
  await page.goto(app(link));
  await expect(page.getByRole("heading", { name: "Welcome to Casamia" })).toBeVisible();
  await expect(page.getByPlaceholder("Email")).toHaveValue(person.email);
  await page.getByPlaceholder("First name").fill(person.name);
  await page.getByPlaceholder("Last name").fill("Adel");
  await page.getByPlaceholder("Password", { exact: true }).fill(person.password);
  await page.getByPlaceholder("Repeat password").fill(person.password);
  await page.getByRole("button", { name: "Create account" }).click();
}

/** Their line on the Team page. */
const rowOf = (team: Page, email: string) =>
  team.getByRole("row").filter({ has: team.getByRole("cell", { name: email, exact: true }) });

/** The page, opened by its address, says no. */
async function refused(page: Page, path: string) {
  await page.goto(app(path));
  await expect(page.getByText("Access Denied"), path).toBeVisible();
}

/** The names in the menu at the side, in its order. */
const menuOf = async (page: Page) =>
  (await page.locator("aside nav a, aside a[href^='/app/']").allTextContents())
    .map((name) => name.trim())
    .filter((name) => name !== "");

test("the Owner adds two people on the Team page, who appear as invited", async ({ browser }) => {
  const { office, team } = await openAdmin(browser, "/team");
  await expect(team.getByRole("heading", { name: "Team", level: 1 })).toBeVisible();
  for (const [person, role] of [
    [SALMA, "Sales"],
    [HANY, "Workshop"],
  ] as const) {
    await team.getByRole("button", { name: "Add a person" }).click();
    const drawer = team.getByRole("dialog", { name: "Add a person" });
    await drawer.getByRole("textbox", { name: "Email" }).fill(person.email);
    await drawer.getByRole("radio", { name: role }).click();
    if (person === SALMA) expect(await seriousA11yIssues(team)).toEqual([]);
    await drawer.getByRole("button", { name: "Send invitation" }).click();
    await expect(drawer).toBeHidden();
    const row = rowOf(team, person.email);
    await expect(row).toContainText(role);
    await expect(row).toContainText("Invited, until");
  }
  expect(await seriousA11yIssues(team)).toEqual([]);
  await office.close();
});

test("each chooses a password with their invitation, once, and has only their role's pages", async ({
  browser,
}) => {
  const link = await linkIn(SALMA.email, "invite");
  const hers = await browserOf(browser);
  await accept(hers.page, SALMA, link);
  await expect(hers.page.getByText("Your account has been registered")).toBeVisible();
  await accept(hers.page, SALMA, link);
  await expect(hers.page.getByText("The invite is invalid")).toBeVisible();

  await enter(hers.page, SALMA);
  await expect(hers.page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await expect
    .poll(() => menuOf(hers.page))
    .toEqual([
      "Orders",
      "Orders",
      "Draft Orders",
      "Products",
      "Inventory",
      "Customers",
      "Consultations",
      "Reviews",
      "Settings",
    ]);
  for (const path of [...SHOP_PAGES, ...OWNER_PAGES, "/team"]) await refused(hers.page, path);
  await hers.office.close();

  const his = await browserOf(browser);
  await accept(his.page, HANY, await linkIn(HANY.email, "invite"));
  await expect(his.page.getByText("Your account has been registered")).toBeVisible();
  await enter(his.page, HANY);
  await expect(his.page.getByRole("heading", { name: "Profile" })).toBeVisible();
  await expect.poll(() => menuOf(his.page)).toEqual(["Settings", "Profile"]);
  for (const path of [...SALES_PAGES, ...SHOP_PAGES, "/team"]) await refused(his.page, path);
  await his.office.close();
});

test("the Owner has every page but Medusa's own page of users", async ({ browser }) => {
  const { office, team: page } = await openAdmin(browser, "/orders");
  await expect(page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();
  await expect
    .poll(() => menuOf(page))
    .toEqual(
      expect.arrayContaining([
        "Orders",
        "Products",
        "Inventory",
        "Customers",
        "Promotions",
        "Price Lists",
        "Codes and offers",
        "Consultations",
        "Custom size rules",
        "Delivery fees",
        "Homepage content",
        "Looks",
        "Newsletter",
        "Reviews",
        "Shop order",
        "Team",
        "Settings",
      ]),
    );
  await refused(page, "/settings/users");
  await office.close();
});

test("a role changed or an account switched off counts from the next click", async ({
  browser,
}) => {
  const hers = await browserOf(browser);
  await enter(hers.page, SALMA);
  await expect(hers.page.getByRole("heading", { name: "Orders", level: 1 })).toBeVisible();

  const { office, team } = await openAdmin(browser, "/team");
  const press = async (item: string) => {
    await rowOf(team, SALMA.email).getByRole("button").click();
    await team.getByRole("menuitem", { name: item, exact: true }).click();
  };
  await press("Change role");
  await team.getByRole("radio", { name: "Workshop" }).click();
  await team.getByRole("button", { name: "Save" }).click();
  await expect(team.getByText(`${SALMA.name} Adel is now Workshop`)).toBeVisible();
  await hers.page.getByRole("link", { name: "Customers" }).click();
  await expect(hers.page.getByText("Access Denied")).toBeVisible();

  await press("Switch off");
  await team.getByRole("alertdialog").getByRole("button", { name: "Switch off" }).click();
  await expect(team.getByText(`${SALMA.name} Adel is switched off`)).toBeVisible();
  await hers.page.getByRole("link", { name: "Products" }).click();
  await expect(hers.page.getByPlaceholder("Password")).toBeVisible();
  await enter(hers.page, SALMA);
  await expect(hers.page.getByText("Invalid email or password")).toBeVisible();

  await press("Switch on");
  await expect(team.getByText(`${SALMA.name} Adel is switched on`)).toBeVisible();
  await enter(hers.page, SALMA);
  // Back on the page she was on, which her new role has not.
  await expect.poll(() => menuOf(hers.page)).toEqual(["Settings"]);
  await expect(hers.page.getByText("Access Denied")).toBeVisible();
  await hers.office.close();
  await office.close();
});

test("the only Owner stays Owner", async ({ browser }) => {
  const { office, team } = await openAdmin(browser, "/team");
  const row = rowOf(team, setting("ADMIN_EMAIL"));
  await row.getByRole("button").click();
  await team.getByRole("menuitem", { name: "Switch off" }).click();
  await team.getByRole("alertdialog").getByRole("button", { name: "Switch off" }).click();
  await expect(team.getByText("The team always has an owner")).toBeVisible();
  await expect(row).toContainText("Active");
  await office.close();
});

test("five wrong passwords pause signing in, and a new password by email opens it", async ({
  browser,
}) => {
  const { office, page } = await browserOf(browser);
  for (let wrong = 0; wrong < 5; wrong++) {
    await enter(page, { email: HANY.email, password: `wrong-${String(wrong)}` });
    await expect(page.getByText("Invalid email or password")).toBeVisible();
  }
  await enter(page, HANY);
  await expect(page.getByText("Too many wrong passwords")).toBeVisible();

  // The same words for an address with an account and for one without; only the first gets an email.
  const nobody = `nobody+${run}@example.com`;
  for (const email of [nobody, HANY.email]) {
    await page.goto(app("/login"));
    await page.getByRole("link", { name: "Reset" }).click();
    await expect(page.getByRole("heading", { name: "Reset password" })).toBeVisible();
    await page.getByPlaceholder("Email").fill(email);
    await page.getByRole("button", { name: "Send reset instructions" }).click();
    await expect(page.getByText("If this address has an account, a link")).toBeVisible();
  }
  const link = await linkIn(HANY.email, "reset-password");
  expect(await emailsTo(admin.api, nobody)).toEqual([]);

  const choose = async (password: string) => {
    await page.goto(app(link));
    await page.getByPlaceholder("New password", { exact: true }).fill(password);
    await page.getByPlaceholder("Repeat new password").fill(password);
    await page.getByRole("button", { name: "Reset password" }).click();
  };
  await choose("Hany-Password-2");
  await expect(page.getByText("Password reset successful")).toBeVisible();
  await enter(page, { ...HANY, password: "Hany-Password-2" });
  await expect(page.getByRole("heading", { name: "Profile" })).toBeVisible();

  // The link worked once.
  await choose("Hany-Password-3");
  await expect(page.getByText("Password reset successful")).toBeHidden();
  await enter(page, { ...HANY, password: "Hany-Password-3" });
  await expect(page.getByText("Invalid email or password")).toBeVisible();
  await office.close();
});
