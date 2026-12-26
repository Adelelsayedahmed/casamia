// The team's people, for the tests of their accounts and of what each does (feature 005): added on
// the Team page or through the Admin API, their links read in Mailpit, and signed in in a browser of
// their own.
import { type Browser, expect, type Page, type ViewportSize } from "@playwright/test";
import { type Admin, setting } from "./admin";
import { emailsTo, textOf } from "./mailpit";

export interface Person {
  name: string;
  email: string;
  password: string;
}

/** Someone of this run's team, with an email of their own. */
export const person = (name: string, run: string): Person => ({
  name,
  email: `${name.toLowerCase()}+${run}@example.com`,
  password: `${name}-Password-1`,
});

/** A page of the dashboard, by its address. */
export const app = (path: string) => `${setting("MEDUSA_BACKEND_URL")}/app${path}`;

/** A browser of someone else's, as the proxy in front of the admin says in production. */
export async function browserOf(
  browser: Browser,
  viewport: ViewportSize = { width: 1440, height: 1000 },
) {
  const office = await browser.newContext({
    viewport,
    extraHTTPHeaders: { "x-forwarded-proto": "https" },
  });
  return { office, page: await office.newPage() };
}

/** The newest link to this page of the dashboard, of the emails to this address. */
export async function linkIn(admin: Admin, email: string, page: "invite" | "reset-password") {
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

/** Signs in on the dashboard's own page. */
export async function enter(page: Page, person: Pick<Person, "email" | "password">) {
  await page.goto(app("/login"));
  await fillSignIn(page, person);
}

/** The same, already on that page. */
export async function fillSignIn(
  page: Page,
  { email, password }: Pick<Person, "email" | "password">,
) {
  await page.getByPlaceholder("Email").fill(email);
  await page.getByPlaceholder("Password").fill(password);
  await page.getByRole("button", { name: "Continue with Email" }).click();
}

/** Adds someone with a role and accepts their invitation, through the routes the pages call. */
export async function hire(admin: Admin, someone: Person, role: "sales" | "workshop") {
  const { api, owner } = admin;
  const { email, password, name } = someone;
  const added = await api.post("/admin/team", { ...owner, data: { email, role } });
  expect(added.status()).toBeLessThan(300);
  const link = await linkIn(admin, email, "invite");
  const chosen = await api.post("/auth/user/emailpass/register", { data: { email, password } });
  const { token } = (await chosen.json()) as { token: string };
  const accepted = await api.post(`/admin/invites/accept?${link.split("?")[1] as string}`, {
    headers: { authorization: `Bearer ${token}` },
    data: { email, first_name: name, last_name: "Adel" },
  });
  expect(accepted.status()).toBe(200);
}

/** Switches these people off, so that nobody made for a test can sign in after it. */
export async function letGo(admin: Admin, people: readonly Person[]) {
  const answer = await admin.api.get("/admin/team", admin.owner);
  const team = ((await answer.json()) as { people: { id: string; email: string }[] }).people;
  for (const { id, email } of team) {
    if (!people.some((someone) => someone.email === email)) continue;
    await admin.api.post(`/admin/team/${id}`, { ...admin.owner, data: { status: "off" } });
  }
}
