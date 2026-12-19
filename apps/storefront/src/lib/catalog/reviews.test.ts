import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createReviewReader, homeReviews, type Review, toReviews } from "./reviews";

// T134, T139, contracts/store-api.md "Reviews", FR-046, FR-047: approved reviews, read with the same
// saved-copy rule as the catalogue: a copy for each product's list and one for the homepage's.
const settings = {
  medusaBackendUrl: "http://localhost:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};
const mona = {
  id: "rev_mona",
  display_name: "Mona A.",
  body: "Beautifully made.",
  locale: "en",
  created_at: "2026-12-04T10:00:00.000Z",
};
const arabic = {
  id: "rev_arabic",
  display_name: "منى",
  body: "صنعة جميلة.",
  locale: "ar",
  created_at: "2026-12-01T10:00:00.000Z",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const placeholders = [{ name: "Sample review", text: "A placeholder.", lang: "en" as const }];

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json({ reviews: [mona, arabic] })));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
/** What a read gave, by one field of each review. */
const listed = (answer: Review[] | "unavailable", field: "id" | "name" = "id") =>
  answer === "unavailable" ? answer : answer.map((review) => review[field]);
const asked = (call = 0) => {
  const [url, init] = fetchMock.mock.calls[call] as [URL | string, RequestInit];
  return {
    path: new URL(url).pathname,
    key: new Headers(init.headers).get("x-publishable-api-key"),
  };
};

describe("toReviews", () => {
  it("keeps what the pages show, in the backend's order", () => {
    expect(toReviews([mona, arabic] as Parameters<typeof toReviews>[0])).toEqual([
      {
        id: "rev_mona",
        name: "Mona A.",
        text: "Beautifully made.",
        lang: "en",
        date: mona.created_at,
      },
      { id: "rev_arabic", name: "منى", text: "صنعة جميلة.", lang: "ar", date: arabic.created_at },
    ]);
  });
});

describe("homeReviews", () => {
  it("shows the picked reviews, in their own language", () => {
    const picked = toReviews([arabic] as Parameters<typeof toReviews>[0]);
    expect(homeReviews(picked, placeholders)).toEqual([
      { name: "منى", text: "صنعة جميلة.", lang: "ar" },
    ]);
  });

  it("keeps the placeholders until one is picked, or while the reviews cannot be read", () => {
    expect(homeReviews([], placeholders)).toBe(placeholders);
    expect(homeReviews("unavailable", placeholders)).toBe(placeholders);
  });
});

describe("the reviews from the backend", () => {
  it("are a product's approved reviews, asked for by its id with the storefront's key", async () => {
    const reader = createReviewReader(settings);
    expect(listed(await reader.getProductReviews("prod_sofa"))).toEqual(["rev_mona", "rev_arabic"]);
    expect(asked()).toEqual({ path: "/store/products/prod_sofa/reviews", key: "pk_test" });
  });

  it("keep a saved copy for each product, read once until it is old", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-19T10:00:00Z") });
    const reader = createReviewReader(settings);
    await reader.getProductReviews("prod_sofa");
    await reader.getProductReviews("prod_sofa");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await reader.getProductReviews("prod_table");
    expect(asked(1).path).toBe("/store/products/prod_table/reviews");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // Read again in the background before CATALOG_CACHE_SECONDS have passed (4/5 of it).
    fetchMock.mockImplementation(() => Promise.resolve(json({ reviews: [arabic] })));
    await vi.advanceTimersByTimeAsync(240_000);
    expect(listed(await reader.getProductReviews("prod_sofa"))).toEqual(["rev_arabic"]);
  });

  it("are the ones picked for the homepage", async () => {
    const reader = createReviewReader(settings);
    expect(listed(await reader.getHomepageReviews(), "name")).toEqual(["Mona A.", "منى"]);
    expect(asked().path).toBe("/store/reviews/homepage");
  });

  it("are unavailable, and the outage logged, when the backend fails before any copy", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({ message: "down" }, 500)));
    const reader = createReviewReader(settings);
    expect(await reader.getProductReviews("prod_sofa")).toBe("unavailable");
    expect(await reader.getHomepageReviews()).toBe("unavailable");
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain("reviews");
  });

  it("refuse an answer that does not match, as a failure", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(json({ reviews: [{ ...mona, locale: "fr" }] })),
    );
    expect(await createReviewReader(settings).getProductReviews("prod_sofa")).toBe("unavailable");
  });

  it("are read once for the whole server, from its settings", async () => {
    vi.resetModules();
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://localhost:9000");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    const shared = await import("./reviews");
    expect(listed(await shared.getProductReviews("prod_sofa"))).toEqual(["rev_mona", "rev_arabic"]);
    expect(listed(await shared.getHomepageReviews())).toEqual(["rev_mona", "rev_arabic"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
