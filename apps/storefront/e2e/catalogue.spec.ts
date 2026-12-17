import { type ChildProcess, spawn } from "node:child_process";
import { createServer, request } from "node:http";
import type { AddressInfo } from "node:net";
import { type APIRequestContext, expect, type Page, test } from "@playwright/test";

// T144, FR-041, FR-042: the categories come from the backend. A room made in the admin reaches
// the homepage, the menu and the footer once the saved copy is older than CATALOG_CACHE_SECONDS
// (2 s here); with the backend stopped the site shows its saved copy and logs the outage once;
// a storefront started while the backend is down leaves the category cards and links out and
// shows every other section. The shop pages (feature 002, FR-050) keep showing their pieces from
// the saved copy, and without one show the quiet error page, not an empty shop. Runs against the seeded backend with the placeholder catalogue
// (MEDUSA_BACKEND_URL, MEDUSA_PUBLISHABLE_KEY) and signs in as the owner (ADMIN_EMAIL,
// ADMIN_PASSWORD), as CI does. It starts two storefronts of its own, on ports 3201 and 3202.
test.describe.configure({ mode: "serial" });

function setting(name: string): string {
  const value = process.env[name];
  if (!value)
    throw new Error(`Set ${name} to run the catalogue tests (see .github/workflows/ci.yml).`);
  return value;
}

/**
 * The homepage sections the backend fills: the categories' (data-model.md D3; Storage, For the table
 * and Textiles & Decor share one band since 16 Dec 2026), and the collections': Picked for you and
 * the large photos; and the looks' banner.
 */
const categorySections = ["rooms", "mattress_banner", "corners", "looks", "picked", "collections"];
const study = {
  en: { name: "Study", caption: "Desks, shelves and chairs", alt: "A desk by a window" },
  ar: { name: "المكتب", caption: "مكاتب ورفوف وكراسي", alt: "مكتب بجوار نافذة" },
};
const furnitureMenu = { en: "Furniture", ar: "الأثاث" };
const roomsPanel = { en: "Furniture: rooms", ar: "الأثاث: الغرف" };
const living = { en: "Living", ar: "المعيشة" };
const mainNav = { en: "Main", ar: "القائمة الرئيسية" };
// A 1×1 PNG.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

/** Stands between a storefront and the backend, so a test can stop the backend for it. */
async function backendLink(target: string) {
  const server = createServer((incoming, answer) => {
    const forward = request(
      new URL(incoming.url ?? "/", target),
      { method: incoming.method, headers: incoming.headers },
      (reply) => {
        answer.writeHead(reply.statusCode ?? 502, reply.headers);
        reply.pipe(answer);
      },
    );
    forward.on("error", () => answer.destroy());
    incoming.pipe(forward);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    stop: () =>
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
        server.closeAllConnections();
      }),
  };
}

interface Storefront {
  url: string;
  process: ChildProcess;
  /** What the storefront has written to its error log. */
  errors: () => string;
}

/** `next start` on the built site, reading the categories through `backend`. */
async function startStorefront(port: number, backend: string): Promise<Storefront> {
  const url = `http://localhost:${String(port)}`;
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--port", String(port)],
    {
      env: {
        ...process.env,
        SITE_URL: url,
        SITE_INDEXABLE: "false",
        MEDUSA_BACKEND_URL: backend,
        CATALOG_CACHE_SECONDS: "2",
      },
      stdio: ["ignore", "ignore", "pipe"],
    },
  );
  let errors = "";
  child.stderr.on("data", (chunk: Buffer) => {
    errors += chunk.toString();
  });
  await expect(async () => {
    expect((await fetch(`${url}/en`)).status).toBe(200);
  }).toPass({ timeout: 30_000 });
  return { url, process: child, errors: () => errors };
}

const sectionsOf = (page: Page) =>
  page
    .locator("[data-section]")
    .evaluateAll((all) => all.map((s) => s.getAttribute("data-section")));

let api: APIRequestContext;
let owner: { headers: Record<string, string> };
let link: Awaited<ReturnType<typeof backendLink>>;
let storefront: Storefront;
let restarted: Storefront | undefined;
let made: { category: string; photo: string } | undefined;
let fullPage: (string | null)[] = [];
/** The pieces of the Living page in each language, as the running backend gives them. */
const livingPieces: Partial<Record<"en" | "ar", string[]>> = {};
const pieces = (page: Page) => page.locator("main ul[aria-label] > li a[href]:has(.reveal)");

test.beforeAll(async ({ playwright }) => {
  api = await playwright.request.newContext({ baseURL: setting("MEDUSA_BACKEND_URL") });
  const signIn = await api.post("/auth/user/emailpass", {
    data: { email: setting("ADMIN_EMAIL"), password: setting("ADMIN_PASSWORD") },
  });
  expect(signIn.status()).toBe(200);
  owner = {
    headers: { authorization: `Bearer ${((await signIn.json()) as { token: string }).token}` },
  };
  link = await backendLink(setting("MEDUSA_BACKEND_URL"));
  storefront = await startStorefront(3201, link.url);
});

test.afterAll(async () => {
  storefront.process.kill();
  restarted?.process.kill();
  await link.stop();
  if (made) {
    // The photo first: removing it deletes its file from the backend's storage.
    expect((await api.delete(`/admin/category-images/${made.photo}`, owner)).status()).toBe(200);
    expect((await api.delete(`/admin/product-categories/${made.category}`, owner)).status()).toBe(
      200,
    );
  }
  await api.dispose();
});

test("a room made in the admin appears on the homepage, in the menu and the footer", async ({
  page,
}) => {
  const furniture = (
    (await (
      await api.get("/admin/product-categories?handle=furniture&fields=id", owner)
    ).json()) as { product_categories: { id: string }[] }
  ).product_categories[0]?.id;
  const created = await api.post("/admin/product-categories", {
    ...owner,
    data: {
      name: study.en.name,
      handle: "e2e-study",
      description: study.en.caption,
      parent_category_id: furniture,
      is_active: true,
      metadata: { home_section: "rooms" },
    },
  });
  expect(created.status()).toBe(200);
  const category = ((await created.json()) as { product_category: { id: string } }).product_category
    .id;
  const translated = await api.post("/admin/translations/batch", {
    ...owner,
    data: {
      create: [
        {
          reference_id: category,
          reference: "product_category",
          locale_code: "ar-EG",
          translations: { name: study.ar.name, description: study.ar.caption },
        },
      ],
    },
  });
  expect(translated.status()).toBe(200);
  const uploaded = await api.post("/admin/uploads", {
    ...owner,
    multipart: { files: { name: "study.png", mimeType: "image/png", buffer: PNG } },
  });
  const [file] = ((await uploaded.json()) as { files: { id: string; url: string }[] }).files;
  const photo = await api.post("/admin/category-images", {
    ...owner,
    data: {
      category_id: category,
      url: file?.url,
      file_id: file?.id,
      alt_en: study.en.alt,
      alt_ar: study.ar.alt,
    },
  });
  expect(photo.status()).toBe(200);
  made = {
    category,
    photo: ((await photo.json()) as { category_image: { id: string } }).category_image.id,
  };

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const locale of ["en", "ar"] as const) {
    const { name, caption, alt } = study[locale];
    const rooms = page.locator('[data-section="rooms"]');
    // Shown as soon as the storefront's saved copy is older than 2 s.
    await expect(async () => {
      await page.goto(`${storefront.url}/${locale}`);
      await expect(rooms.getByText(name, { exact: true })).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 20_000 });
    await expect(rooms.getByText(caption, { exact: true })).toBeVisible();
    await expect(rooms.getByRole("img", { name: alt })).toBeVisible();

    await page
      .getByRole("navigation", { name: mainNav[locale] })
      .getByRole("link", { name: furnitureMenu[locale], exact: true })
      .hover();
    await expect(
      page
        .getByRole("region", { name: roomsPanel[locale] })
        .getByRole("link", { name: `${name} ${caption}`, exact: true }),
    ).toBeVisible();
    await expect(page.locator("footer").getByRole("link", { name, exact: true })).toBeVisible();
  }
  fullPage = await sectionsOf(page);
});

test("a category's page lists its pieces", async ({ page }) => {
  for (const locale of ["en", "ar"] as const) {
    await page.goto(`${storefront.url}/${locale}/shop/living`);
    livingPieces[locale] = await pieces(page).allTextContents();
    expect(livingPieces[locale].length).toBeGreaterThan(0);
  }
});

test("with the backend stopped, the site shows its saved copy and logs the outage once", async ({
  page,
}) => {
  await link.stop();
  const rooms = page.locator('[data-section="rooms"]');
  for (const locale of ["en", "ar"] as const) {
    // Older than 2 s, so the storefront asks the backend, which does not answer.
    await page.waitForTimeout(2_500);
    await page.goto(`${storefront.url}/${locale}`);
    await expect(rooms.getByText(study[locale].name, { exact: true })).toBeVisible();
    expect(await sectionsOf(page)).toEqual(fullPage);
  }
  // The page reads two lists, the categories and (for the menus) the pieces: one line for each,
  // however many visits.
  for (const list of ["categories", "catalogue"]) {
    const line = `The ${list} could not be read from the backend`;
    expect(storefront.errors().split(line).length - 1, list).toBe(1);
  }
});

test("with the backend stopped, a category's page shows its saved pieces (FR-050)", async ({
  page,
}) => {
  for (const locale of ["en", "ar"] as const) {
    await page.waitForTimeout(2_500);
    const response = await page.goto(`${storefront.url}/${locale}/shop/living`);
    expect(response?.status()).toBe(200);
    expect(await pieces(page).allTextContents()).toEqual(livingPieces[locale]);
  }
});

test("a storefront started while the backend is down leaves out the category cards and links", async ({
  page,
}) => {
  restarted = await startStorefront(3202, link.url);
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const locale of ["en", "ar"] as const) {
    await page.goto(`${restarted.url}/${locale}`);
    expect(await sectionsOf(page)).toEqual(
      fullPage.filter((s) => !categorySections.includes(s ?? "")),
    );
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.getByRole("link", { name: furnitureMenu[locale], exact: true })).toHaveCount(
      0,
    );
    await expect(page.getByRole("link", { name: living[locale], exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: study[locale].name, exact: true })).toHaveCount(0);
  }
});

test("without a saved copy, a shop page is the quiet error page, not an empty shop (FR-050)", async ({
  page,
}) => {
  const sorry = { en: "Something went wrong", ar: "حدث خطأ ما" };
  for (const locale of ["en", "ar"] as const) {
    for (const path of [
      "/shop",
      "/shop/living",
      "/collections/picked-for-you",
      "/sale",
      "/search?q=sofa",
      "/looks",
    ]) {
      const response = await page.goto(`${restarted?.url ?? ""}/${locale}${path}`);
      expect(response?.status(), path).toBe(500);
      await expect(page.getByRole("heading", { level: 1, name: sorry[locale] })).toBeVisible();
      await expect(page.locator("footer")).toBeVisible();
    }
  }
});
