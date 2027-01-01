import type { APIRequestContext } from "@playwright/test";
import { expect, type Locale, test } from "./fixtures";
import { BASE_URL } from "./site";

// Feature 006 T040, US5, quickstart Phase 4, SC-006, FR-021 to FR-025, contracts/search.md: every kind
// of public page read as a search engine and as WhatsApp read it: the HTML alone, without a browser.
// Each has its own title, line and photo in its language; the photo is a JPEG WhatsApp takes; what
// the data says is what the page shows. That private pages stay out is checked too.
const PAGES = {
  en: {
    "": "Casamia",
    "/shop": "All pieces",
    "/shop/living": "Living",
    "/collections/picked-for-you": "Picked for you",
    "/sale": "Sale",
    "/looks": "Shop the look",
    "/products/nile-sofa": "Nile sofa",
    "/help/returns": "Returns",
    "/privacy": "Privacy",
  },
  ar: {
    "": "كازاميا",
    "/shop": "كل القطع",
    "/shop/living": "المعيشة",
    "/collections/picked-for-you": "اخترنا لك",
    "/sale": "التخفيضات",
    "/looks": "تسوّق الغرفة كاملة",
    "/products/nile-sofa": "كنبة النيل",
    "/help/returns": "الإرجاع",
    "/privacy": "الخصوصية",
  },
} as const;
/** The most WhatsApp surely shows (research R8). */
const MOST_BYTES = 300_000;

const decoded = (text: string) =>
  text
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");

/** A page as its HTML alone says it. */
async function read(request: APIRequestContext, path: string) {
  const answer = await request.get(path, { headers: { accept: "text/html" } });
  const html = await answer.text();
  const tags = new Map<string, string[]>();
  for (const [tag] of html.matchAll(/<meta [^>]+>/g)) {
    const name = /(?:name|property)="([^"]+)"/.exec(tag)?.[1];
    const content = /content="([^"]*)"/.exec(tag)?.[1];
    if (name === undefined || content === undefined) continue;
    tags.set(name, [...(tags.get(name) ?? []), decoded(content)]);
  }
  const data = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map(
    ([, json]) => JSON.parse(json as string) as Record<string, unknown>,
  );
  return {
    status: answer.status(),
    title: decoded(/<title>([^<]*)<\/title>/.exec(html)?.[1] ?? ""),
    meta: (name: string) => tags.get(name)?.[0] ?? "",
    data: (type: string) => data.find((one) => one["@type"] === type),
    graph: () => data.flatMap((one) => (one["@graph"] ?? []) as Record<string, unknown>[]),
  };
}

test("every kind of public page has its own title, line and photo for a shared link", async ({
  request,
  siteLocale,
}) => {
  const seen = new Map<string, string>();
  for (const [path, title] of Object.entries(PAGES[siteLocale])) {
    const page = await read(request, `/${siteLocale}${path}`);
    const what = `/${siteLocale}${path}`;
    expect(page.status, what).toBe(200);
    expect(page.meta("og:title"), what).toBe(title);
    expect(page.title, what).toContain(title);
    const line = page.meta("description");
    expect(line.length, what).toBeGreaterThan(15);
    expect(line.length, what).toBeLessThanOrEqual(155);
    expect(page.meta("og:description"), what).toBe(line);
    expect([...seen], `${what} has a line of its own`).not.toContainEqual([
      expect.anything(),
      line,
    ]);
    seen.set(path, line);
    expect(page.meta("og:url"), what).toBe(`${BASE_URL}${what}`);
    expect([page.meta("og:locale"), page.meta("og:locale:alternate")], what).toEqual(
      siteLocale === "en" ? ["en_US", "ar_EG"] : ["ar_EG", "en_US"],
    );
    expect(page.meta("twitter:card"), what).toBe("summary_large_image");

    // The photo as WhatsApp asks for it: a picture it knows, and small enough.
    const photo = page.meta("og:image");
    expect(photo, what).toMatch(new RegExp(`^${BASE_URL}/_next/image\\?`));
    expect(page.meta("og:image:alt"), what).not.toBe("");
    const answer = await request.get(photo, { headers: { accept: "image/jpeg,image/png" } });
    expect(answer.status(), photo).toBe(200);
    expect(answer.headers()["content-type"], what).toMatch(/^image\/(jpeg|png)$/);
    expect((await answer.body()).length, what).toBeLessThan(MOST_BYTES);
  }
});

const price = (locale: Locale) => (locale === "en" ? /EGP ([\d,]+)/ : /([\d,]+) ج\.م/);

test("a piece's data says the price, the delivery and the returns its page shows", async ({
  page,
  request,
  siteLocale,
}) => {
  const path = `/${siteLocale}/products/nile-sofa`;
  const offer = (await read(request, path)).data("Product")?.offers as Record<string, unknown>;
  await page.goto(path);
  const shown = price(siteLocale).exec(await page.getByRole("main").innerText())?.[1];
  expect(offer.price).toBe(shown?.replace(",", ""));
  expect(offer).toMatchObject({
    url: `${BASE_URL}${path}`,
    priceCurrency: "EGP",
    itemCondition: "https://schema.org/NewCondition",
    hasMerchantReturnPolicy: { merchantReturnLink: `${BASE_URL}/${siteLocale}/help/returns` },
  });

  // The highest of the fees on the delivery page, or nothing while none is set.
  await page.goto(`/${siteLocale}/help/delivery`);
  const fees = (await page.getByRole("main").getByRole("table").innerText())
    .split("\n")
    .flatMap((line) => price(siteLocale).exec(line)?.[1] ?? [])
    .map((fee) => Number(fee.replace(",", "")));
  const shipping = offer.shippingDetails as { shippingRate: { maxValue: number } } | undefined;
  expect(shipping?.shippingRate.maxValue ?? 0).toBe(Math.max(0, ...fees));

  const way = (await read(request, path)).data("BreadcrumbList")?.itemListElement as {
    name: string;
    item: string;
  }[];
  expect(way.length).toBeGreaterThanOrEqual(3);
  for (const { item } of way) expect((await request.get(item)).status(), item).toBe(200);
});

test("the homepage says who the shop is", async ({ request, siteLocale }) => {
  const [store] = (await read(request, `/${siteLocale}`)).graph();
  expect(store).toMatchObject({
    "@type": "OnlineStore",
    name: PAGES[siteLocale][""],
    url: `${BASE_URL}/${siteLocale}`,
  });
  const logo = await request.get(String(store?.logo));
  expect(logo.headers()["content-type"]).toBe("image/png");
});

test("search engines are kept out of the private pages and the empty ones", async ({
  request,
  siteLocale,
}) => {
  // This site is kept out as a whole (SITE_INDEXABLE), in other words than a page's own rule.
  expect((await read(request, `/${siteLocale}/shop`)).meta("robots")).toBe("noindex, nofollow");
  for (const path of ["/bag", "/account/sign-in", "/search?q=sofa"]) {
    expect((await read(request, `/${siteLocale}${path}`)).meta("robots"), path).toBe("noindex");
  }
  const sitemap = await (await request.get(`/${siteLocale}/sitemap.xml`)).text();
  expect(sitemap).toContain(`${BASE_URL}/${siteLocale}/help/returns`);
  expect(sitemap).toContain(`${BASE_URL}/${siteLocale}/privacy`);
  for (const path of ["/bag", "/account", "/orders", "/pay", "/search", "/coming-soon"]) {
    expect(sitemap, path).not.toContain(`/${siteLocale}${path}<`);
  }
});
