// The backend's Admin API, for the tests that set things up there (feature 003): signed in as the
// owner (ADMIN_EMAIL, ADMIN_PASSWORD) at MEDUSA_BACKEND_URL, as CI does.
import {
  type APIRequestContext,
  type Browser,
  expect,
  type Locator,
  type PlaywrightWorkerArgs,
} from "@playwright/test";

export function setting(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(
      `Set ${name} to run the tests against the backend (see .github/workflows/ci.yml).`,
    );
  return value;
}

export interface Admin {
  api: APIRequestContext;
  /** The owner's token, to spread into each call. */
  owner: { headers: Record<string, string> };
}

export async function signIn(playwright: PlaywrightWorkerArgs["playwright"]): Promise<Admin> {
  const api = await playwright.request.newContext({ baseURL: setting("MEDUSA_BACKEND_URL") });
  const answer = await api.post("/auth/user/emailpass", {
    data: { email: setting("ADMIN_EMAIL"), password: setting("ADMIN_PASSWORD") },
  });
  expect(answer.status()).toBe(200);
  const { token } = (await answer.json()) as { token: string };
  return { api, owner: { headers: { authorization: `Bearer ${token}` } } };
}

export interface Fee {
  code: string;
  fee: number | null;
}

/** The fees of these governorates now, to put back after. */
export async function feesOf(admin: Admin, codes: string[]): Promise<Fee[]> {
  const answer = await admin.api.get("/admin/delivery-fees", admin.owner);
  expect(answer.status()).toBe(200);
  return ((await answer.json()) as { fees: Fee[] }).fees
    .filter((row) => codes.includes(row.code))
    .map(({ code, fee }) => ({ code, fee }));
}

export async function setFees(admin: Admin, fees: Fee[]) {
  const answer = await admin.api.post("/admin/delivery-fees", { ...admin.owner, data: { fees } });
  expect(answer.status()).toBe(200);
}

/** The placeholder catalogue's Nile sofa, 220 cm in linen (EGP 68,000): its product and variant. */
export async function nileSofa(admin: Admin): Promise<{ id: string; variant: string }> {
  const answer = await admin.api.get("/admin/products", {
    ...admin.owner,
    params: { handle: "nile-sofa", fields: "id,variants.id,variants.options.value" },
  });
  const [product] = (
    (await answer.json()) as {
      products: { id: string; variants: { id: string; options: { value: string }[] }[] }[];
    }
  ).products;
  const variant = product?.variants.find((v) => {
    const values = v.options.map((o) => o.value);
    return values.includes("220 cm") && values.includes("Linen");
  });
  expect(variant).toBeDefined();
  return { id: product?.id ?? "", variant: variant?.id ?? "" };
}

/** The one choice of a piece that has only one, by the piece's address. */
export async function onlyVariant(admin: Admin, handle: string): Promise<string> {
  const answer = await admin.api.get("/admin/products", {
    ...admin.owner,
    params: { handle, fields: "id,variants.id" },
  });
  const [product] = ((await answer.json()) as { products: { variants: { id: string }[] }[] })
    .products;
  expect(product?.variants).toHaveLength(1);
  return product?.variants[0]?.id ?? "";
}

/** Moves the order from one stage to the next (feature 005), as on the panel. */
export async function moveOn(admin: Admin, orderId: string, from: string, to: string) {
  const answer = await admin.api.post(`/admin/orders/${orderId}/stage`, {
    ...admin.owner,
    data: { from, to },
  });
  expect(answer.status()).toBe(200);
}

/**
 * "Mark delivered" on the "Casamia order" panel, with the cash still to pay collected; none on an
 * order already paid.
 */
export async function markDelivered(admin: Admin, orderId: string, collected?: number) {
  const answer = await admin.api.post(`/admin/orders/${orderId}/mark-delivered`, {
    ...admin.owner,
    data: { collected },
  });
  expect(answer.status()).toBe(200);
}

/** A page of the admin ("/orders/…"), in a browser of the team's own signed in as the owner. */
export async function openAdmin(browser: Browser, path: string) {
  const office = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
    // As the proxy in front of the admin says in production: a production backend, as CI runs,
    // gives the admin its session cookie over https only.
    extraHTTPHeaders: { "x-forwarded-proto": "https" },
  });
  const team = await office.newPage();
  const app = `${setting("MEDUSA_BACKEND_URL")}/app`;
  await team.goto(`${app}/login`);
  await team.getByPlaceholder("Email").fill(setting("ADMIN_EMAIL"));
  await team.getByPlaceholder("Password").fill(setting("ADMIN_PASSWORD"));
  await team.getByRole("button", { name: "Continue with Email" }).click();
  await expect(team).not.toHaveURL(/\/login/);
  await team.goto(`${app}${path}`);
  return { office, team };
}

/** The order's page in the admin, with its "Casamia order" panel. */
export async function openPanel(browser: Browser, orderId: string) {
  const { office, team } = await openAdmin(browser, `/orders/${orderId}`);
  await expect(team.getByRole("heading", { name: "Casamia order" })).toBeVisible();
  return { office, team };
}

/** Waits until a form that just opened has slid into place: a press while it still moves can miss. */
export async function slidIn(form: Locator) {
  await expect(form).toBeVisible();
  await form.evaluate((element) =>
    Promise.all(element.getAnimations().map((slide) => slide.finished)),
  );
}
