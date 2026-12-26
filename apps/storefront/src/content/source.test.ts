// @vitest-environment node
import {
  contentOf,
  type HomeContent,
  homeContent,
  siteContent,
  startValues,
} from "@casamia/site-content";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createContentReader, currentSale, currentSiteContent, pick } from "./source";

// T088, FR-031, research R8, contracts/store-api.md "Site content": the owner's content comes from
// the backend, with the catalogue's saved copy. Its shapes and words are the package's tests.
const settings = {
  medusaBackendUrl: "http://localhost:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};
const started = contentOf(startValues);
const saved = contentOf({ ...startValues, newsletter: { en: "Letters", ar: "رسائل" } });
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const down = () => Promise.reject(new TypeError("fetch failed"));

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json(started)));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the content from the backend", () => {
  it("is asked for with the storefront's key", async () => {
    expect(await createContentReader(settings).getContent()).toEqual(started);
    const [url, init] = fetchMock.mock.calls[0] as [URL | string, RequestInit];
    expect(new URL(url).pathname).toBe("/store/site-content");
    expect(new Headers(init.headers).get("x-publishable-api-key")).toBe("pk_test");
  });

  it("is kept, and read again before 5 minutes have passed", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z") });
    const reader = createContentReader(settings);
    await reader.getContent();
    fetchMock.mockImplementation(() => Promise.resolve(json(saved)));
    expect(await reader.getContent()).toEqual(started);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(299_000);
    expect(await reader.getContent()).toEqual(saved);
  });

  it("stays the last good copy while the backend is down", async () => {
    vi.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z") });
    fetchMock.mockImplementation(() => Promise.resolve(json(saved)));
    const reader = createContentReader(settings);
    await reader.getContent();
    fetchMock.mockImplementation(down);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(await reader.getContent()).toEqual(saved);
    expect(vi.mocked(console.error)).toHaveBeenCalledTimes(1);
  });

  it("is the starting words without the sale when the site starts while the backend is down", async () => {
    fetchMock.mockImplementation(down);
    const { site, home } = await createContentReader(settings).getContent();
    expect(home.sale).toBeNull();
    expect(site.topBar).toEqual({ ...siteContent.topBar, saleLine: null });
    expect(home.hero).toEqual(homeContent.hero);
    expect({ ...site, topBar: siteContent.topBar }).toEqual(siteContent);
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain("homepage's content");
  });

  it.each([
    ["a part missing", { site: started.site, home: { ...started.home, hero: undefined } }],
    [
      "a text in one language only",
      { ...started, site: { ...started.site, newsletterLine: { en: "News", ar: "" } } },
    ],
    [
      "a link to a program",
      {
        ...started,
        site: {
          ...started.site,
          headerLinks: [{ label: { en: "A", ar: "أ" }, href: "javascript:alert(1)" }],
        },
      },
    ],
    ["something else", "<html>"],
  ])("never shows a wrong answer: %s", async (_, answer) => {
    vi.useFakeTimers({ now: new Date("2026-12-26T10:00:00Z") });
    const reader = createContentReader(settings);
    await reader.getContent();
    fetchMock.mockImplementation(() => Promise.resolve(json(answer)));
    await vi.advanceTimersByTimeAsync(300_000);
    expect(fetchMock.mock.calls.length).toBeGreaterThan(1);
    expect(await reader.getContent()).toEqual(started);
  });
});

describe("content source", () => {
  it("gives the site's and the homepage's content, read once for the whole server", async () => {
    vi.resetModules();
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://localhost:9000");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    fetchMock.mockImplementation(() => Promise.resolve(json(saved)));
    const { contentSource: source } = await import("./source");
    expect(await source.getSiteContent()).toEqual({
      ...siteContent,
      newsletterLine: { en: "Letters", ar: "رسائل" },
    });
    // With the placeholder reviews, shown until the team picks some.
    expect(await source.getHomeContent()).toEqual(homeContent);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("picks one language", () => {
    expect(pick({ en: "Sale", ar: "التخفيضات" }, "en")).toBe("Sale");
    expect(pick({ en: "Sale", ar: "التخفيضات" }, "ar")).toBe("التخفيضات");
  });
});

describe("the sale's end date (FR-029)", () => {
  const sale = homeContent.sale as NonNullable<HomeContent["sale"]>;
  const withEnd = (endDate: string | null): HomeContent => ({
    ...homeContent,
    sale: { ...sale, endDate },
  });
  const jan31 = new Date("2027-01-31T21:59:59Z"); // 23:59:59 on 31 January in Egypt
  const feb1 = new Date("2027-01-31T22:00:00Z"); // 00:00 on 1 February in Egypt

  it("shows the sale and the top bar's sale line through the end date", () => {
    expect(currentSale(withEnd("2027-01-31"), jan31)).not.toBeNull();
    expect(currentSiteContent(siteContent, withEnd("2027-01-31"), jan31)).toBe(siteContent);
  });

  it("removes both from 00:00 the next day, Egypt time", () => {
    expect(currentSale(withEnd("2027-01-31"), feb1)).toBeNull();
    const site = currentSiteContent(siteContent, withEnd("2027-01-31"), feb1);
    expect(site.topBar.saleLine).toBeNull();
    expect(site.topBar.lines).toEqual(siteContent.topBar.lines);
  });

  it("keeps both with no end date", () => {
    expect(currentSale(withEnd(null), feb1)).toEqual(sale);
    expect(currentSiteContent(siteContent, withEnd(null), feb1)).toBe(siteContent);
  });

  it("has no sale without sale content, and leaves the top bar as the content says", () => {
    const none = { ...homeContent, sale: null };
    expect(currentSale(none, feb1)).toBeNull();
    expect(currentSiteContent(siteContent, none, feb1)).toBe(siteContent);
  });
});
