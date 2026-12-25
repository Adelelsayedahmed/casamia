import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import { openAdmin } from "./admin";
import { seriousA11yIssues } from "./fixtures";
import { type Storefront, startStorefront } from "./storefront";

// T018, US1, quickstart Phase 1 step 5, FR-008: a piece in a bag that can no longer be ordered.
// The Luxor coffee table is a one-off with none in stock, made to order; with "allow backorder"
// unticked in the admin its page shows "Sold out", and a bag that held it marks it and cannot go to
// checkout. A piece taken off the shop (a draft) is marked as no longer available. The bag check
// asks the backend on each visit; the product page reads it within the saved-copy time (2 s on this
// test's own storefront, port 3205). The team then sells the same table from stock on its "Casamia
// details" panel, and makes it to order again (Adel, 25 Dec 2026). The test puts both pieces back as
// they were. Runs against the seeded backend with the placeholder catalogue and signs in as the
// owner (ADMIN_EMAIL, ADMIN_PASSWORD), as CI does.
test.describe.configure({ mode: "serial" });

function setting(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`Set ${name} to run the sold-out tests (see .github/workflows/ci.yml).`);
  return value;
}

interface AdminProduct {
  id: string;
  product_detail: { lead_time_weeks: number; delivery_class: string; care_notes: string };
  variants: { id: string }[];
}

const words = {
  en: {
    soldOut: "Sold out",
    marked: "Sold out. Remove it to check out.",
    hidden: "No longer available. Remove it to check out.",
    blocked: "Remove the pieces marked above to check out.",
    checkout: "Checkout",
    add: "Add to bag",
    close: "Close",
  },
  ar: {
    soldOut: "نفدت الكمية",
    marked: "نفدت الكمية. أزلها لإتمام الطلب.",
    hidden: "لم تعد متاحة. أزلها لإتمام الطلب.",
    blocked: "أزل القطع المشار إليها أعلاه لإتمام الطلب.",
    checkout: "إتمام الطلب",
    add: "أضف إلى الحقيبة",
    close: "إغلاق",
  },
} as const;

let api: APIRequestContext;
let owner: { headers: Record<string, string> };
let storefront: Storefront;
let table: AdminProduct;
let vases: AdminProduct;

const productOf = async (handle: string) => {
  const answer = await api.get(
    `/admin/products?handle=${handle}&fields=id,variants.id,*product_detail`,
    owner,
  );
  expect(answer.status()).toBe(200);
  const [product] = ((await answer.json()) as { products: AdminProduct[] }).products;
  expect(product?.variants).toHaveLength(1);
  return product as AdminProduct;
};
const backorder = async (allow: boolean) => {
  const [variant] = table.variants;
  const answer = await api.post(`/admin/products/${table.id}/variants/${variant?.id ?? ""}`, {
    ...owner,
    data: { allow_backorder: allow },
  });
  expect(answer.status()).toBe(200);
};
const publish = async (product: AdminProduct, status: "published" | "draft") => {
  const answer = await api.post(`/admin/products/${product.id}`, { ...owner, data: { status } });
  expect(answer.status()).toBe(200);
};
const addPiece = async (page: Page, handle: string) => {
  await page.goto(`${storefront.url}/en/products/${handle}`);
  await page.getByRole("button", { name: words.en.add }).click();
  await page.getByRole("dialog").getByRole("button", { name: words.en.close }).click();
};
const bagLine = (page: Page, name: string) => page.getByRole("listitem").filter({ hasText: name });

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({ baseURL: setting("MEDUSA_BACKEND_URL") });
  const signIn = await api.post("/auth/user/emailpass", {
    data: { email: setting("ADMIN_EMAIL"), password: setting("ADMIN_PASSWORD") },
  });
  expect(signIn.status()).toBe(200);
  owner = {
    headers: { authorization: `Bearer ${((await signIn.json()) as { token: string }).token}` },
  };
  table = await productOf("luxor-coffee-table");
  vases = await productOf("qena-vases");
  storefront = await startStorefront(3205, setting("MEDUSA_BACKEND_URL"));
});

test.afterAll(async () => {
  // Back as they were, even when a test failed half-way.
  const { lead_time_weeks, delivery_class, care_notes } = table.product_detail;
  const answer = await api.post(`/admin/products/${table.id}/detail`, {
    ...owner,
    data: { sold_as: "made_to_order", lead_time_weeks, delivery_class, care_notes },
  });
  expect(answer.status()).toBe(200);
  await backorder(true);
  await publish(vases, "published");
  storefront.process.kill();
  await api.dispose();
});

test("a one-off piece with none left shows Sold out, and the bag marks it", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await addPiece(page, "luxor-coffee-table");
  await addPiece(page, "fabric-swatches");
  await backorder(false);

  for (const locale of ["en", "ar"] as const) {
    const t = words[locale];
    await expect(async () => {
      await page.goto(`${storefront.url}/${locale}/products/luxor-coffee-table`);
      await expect(page.getByRole("button", { name: t.soldOut, exact: true })).toBeDisabled();
    }).toPass({ timeout: 20_000 });
    await expect(page.getByRole("button", { name: t.add })).toHaveCount(0);

    await page.goto(`${storefront.url}/${locale}/bag`);
    await expect(bagLine(page, t.marked)).toHaveCount(1);
    await expect(page.getByText(t.blocked)).toBeVisible();
    await expect(page.getByRole("button", { name: t.checkout })).toBeDisabled();
    await expect(page.getByRole("link", { name: t.checkout })).toHaveCount(0);
    expect(await seriousA11yIssues(page)).toEqual([]);
  }
});

test("the team sells it from stock on its panel, then makes it to order again", async ({
  page,
  browser,
}) => {
  await backorder(true);
  await page.setViewportSize({ width: 1440, height: 900 });
  const shows = async (locale: "en" | "ar", button: "add" | "soldOut") => {
    await expect(async () => {
      await page.goto(`${storefront.url}/${locale}/products/luxor-coffee-table`);
      await expect(
        page.getByRole("button", { name: words[locale][button], exact: true }),
      ).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 20_000 });
  };
  await shows("en", "add");

  const { office, team } = await openAdmin(browser, `/products/${table.id}`);
  const leadTime = team.getByLabel("Lead time, weeks");
  const weeks = await leadTime.inputValue();
  const choose = async (name: string) => {
    await team.getByRole("radio", { name }).click();
    // The panel's own Save: the page has others.
    await team
      .getByRole("radiogroup", { name: "How it is sold" })
      .locator("xpath=ancestor::*[.//button[normalize-space()='Save']][1]")
      .getByRole("button", { name: "Save" })
      .click();
    await expect(team.getByText("Casamia details saved")).toBeVisible();
  };
  await choose("Sold from stock");
  await expect(leadTime).toHaveCount(0);
  await shows("en", "soldOut");
  await shows("ar", "soldOut");

  await team.reload();
  await expect(team.getByRole("radio", { name: "Sold from stock" })).toBeChecked();
  await choose("Made to order");
  await expect(leadTime).toHaveValue(weeks);
  await shows("en", "add");
  await office.close();
});

test("a piece taken off the shop is marked as no longer available", async ({ page }) => {
  await addPiece(page, "qena-vases");
  await publish(vases, "draft");
  for (const locale of ["en", "ar"] as const) {
    const t = words[locale];
    await page.goto(`${storefront.url}/${locale}/bag`);
    const line = bagLine(page, t.hidden);
    await expect(line).toHaveCount(1);
    // Its page is gone, so its name no longer links there.
    await expect(line.getByRole("heading", { level: 2 }).getByRole("link")).toHaveCount(0);
    await expect(page.getByRole("button", { name: t.checkout })).toBeDisabled();
  }
});
