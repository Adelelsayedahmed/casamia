import { type APIRequestContext, expect, type Page, test } from "@playwright/test";
import { seriousA11yIssues } from "./fixtures";
import { type Storefront, startStorefront } from "./storefront";

// T135, US9, FR-044 to FR-047, SC-010: the test catalogue's reviews of the Nile sofa (three
// approved, one waiting, one rejected). Approving the rejected one in the admin shows it on the
// product page within the saved-copy time (2 s on this test's own storefront), switching it "On
// homepage" puts it in the homepage's reviews in place of the placeholders, and rejecting it again
// takes it away from both: the test leaves the reviews as it found them (a rejected review can be
// approved again, Adel, 19 Dec 2026). Waiting and rejected reviews show nowhere. Runs against the
// seeded backend with the placeholder catalogue (MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY) and
// signs in as the owner (ADMIN_EMAIL, ADMIN_PASSWORD), as CI does; its storefront is on port 3204.
test.describe.configure({ mode: "serial" });

function setting(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`Set ${name} to run the review tests (see .github/workflows/ci.yml).`);
  return value;
}

interface AdminReview {
  id: string;
  body: string;
  status: "waiting" | "approved" | "rejected";
  on_homepage: boolean;
  product: { title: string };
}

const words = {
  en: { title: "Reviews", count: "3 reviews" },
  ar: { title: "التقييمات", count: "3 تقييمات" },
} as const;
/**
 * The first of the homepage's placeholder reviews (its content). Told apart by its text: the test
 * catalogue's reviews are also named "Sample review".
 */
const placeholder =
  "A client's words about their piece will sit here, once real reviews are approved.";

let api: APIRequestContext;
let owner: { headers: Record<string, string> };
let storefront: Storefront;
let waiting: AdminReview;
let rejected: AdminReview;

const change = async (id: string, body: Record<string, unknown>) => {
  const answer = await api.post(`/admin/reviews/${id}`, { ...owner, data: body });
  expect(answer.status()).toBe(200);
};
const reviews = (page: Page, locale: "en" | "ar") =>
  page.getByRole("region", { name: words[locale].title });
/** Opens the page again until `check` passes: the storefront reads the backend every 2 s. */
const soon = async (page: Page, url: string, check: () => Promise<void>) => {
  await expect(async () => {
    await page.goto(url);
    await check();
  }).toPass({ timeout: 20_000 });
};

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({ baseURL: setting("MEDUSA_BACKEND_URL") });
  const signIn = await api.post("/auth/user/emailpass", {
    data: { email: setting("ADMIN_EMAIL"), password: setting("ADMIN_PASSWORD") },
  });
  expect(signIn.status()).toBe(200);
  owner = {
    headers: { authorization: `Bearer ${((await signIn.json()) as { token: string }).token}` },
  };
  const list = (await (await api.get("/admin/reviews", owner)).json()) as {
    reviews: AdminReview[];
  };
  const sofa = list.reviews.filter((r) => r.product.title === "Nile sofa");
  waiting = sofa.find((r) => r.status === "waiting") as AdminReview;
  rejected = sofa.find((r) => r.status === "rejected") as AdminReview;
  expect([waiting, rejected].every(Boolean)).toBe(true);
  storefront = await startStorefront(3204, setting("MEDUSA_BACKEND_URL"));
});

test.afterAll(async () => {
  // Back as it was, even when a test failed half-way.
  await change(rejected.id, { status: "rejected" });
  storefront.process.kill();
  await api.dispose();
});

for (const locale of ["en", "ar"] as const) {
  test(`a product's page lists its approved reviews only (${locale})`, async ({ page }) => {
    await page.goto(`${storefront.url}/${locale}/products/nile-sofa`);
    const section = reviews(page, locale);
    await expect(
      section.getByRole("heading", { level: 2, name: words[locale].title }),
    ).toBeVisible();
    await expect(section.getByText(words[locale].count)).toBeVisible();
    await expect(section.getByRole("listitem")).toHaveCount(3);
    await expect(page.getByText(waiting.body)).toHaveCount(0);
    await expect(page.getByText(rejected.body)).toHaveCount(0);
    // Below the piece, before its looks.
    const looks = page.getByRole("region", { name: /Shop the look|تسوّق الغرفة كاملة/ });
    const [reviewsTop, looksTop] = [
      (await section.boundingBox())?.y ?? 0,
      (await looks.boundingBox())?.y ?? 0,
    ];
    expect(reviewsTop).toBeLessThan(looksTop);
    expect(await seriousA11yIssues(page)).toEqual([]);
  });
}

test("a piece without approved reviews has no reviews section", async ({ page }) => {
  await page.goto(`${storefront.url}/en/products/luxor-coffee-table`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(reviews(page, "en")).toHaveCount(0);
});

test("approving a review in the admin shows it on the product page, and on the homepage once picked; rejecting it takes it away", async ({
  page,
}) => {
  const product = `${storefront.url}/en/products/nile-sofa`;
  const home = `${storefront.url}/en`;
  const homeReviews = page.locator("[data-section='reviews']");

  await change(rejected.id, { status: "approved" });
  await soon(page, product, async () => {
    await expect(reviews(page, "en").getByText(rejected.body)).toBeVisible({ timeout: 1000 });
  });
  await expect(reviews(page, "en").getByText("4 reviews")).toBeVisible();

  // The homepage keeps its placeholders until a review is picked for it.
  await page.goto(home);
  await expect(homeReviews.getByText(placeholder)).toBeVisible();
  await change(rejected.id, { on_homepage: true });
  await soon(page, home, async () => {
    await expect(homeReviews.getByText(rejected.body)).toBeVisible({ timeout: 1000 });
  });
  await expect(homeReviews.getByText(placeholder)).toHaveCount(0);

  await change(rejected.id, { status: "rejected" });
  await soon(page, product, async () => {
    await expect(reviews(page, "en").getByRole("listitem")).toHaveCount(3, { timeout: 1000 });
  });
  await expect(page.getByText(rejected.body)).toHaveCount(0);
  await soon(page, home, async () => {
    await expect(homeReviews.getByText(placeholder)).toBeVisible({
      timeout: 1000,
    });
  });
  // Still nowhere: the waiting one.
  await expect(page.getByText(waiting.body)).toHaveCount(0);
});
