// @vitest-environment node
import { pageParts, pagePaths } from "@casamia/site-content";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv, storePages } from "@/test/categories";
import { testFees } from "@/test/order";
import { createPagesReader, pageAt } from "./pages";

// Feature 006 T009, FR-003, contracts/pages.md "Store API": the pages and the seller's details come
// from the backend, with the catalogue's saved copy. Their shapes and words are the package's tests.
const settings = {
  medusaBackendUrl: "http://localhost:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};
const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json" } });
const saved = storePages({ seller: { tax: "123" } });

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(json(saved)));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("the pages from the backend", () => {
  it("are asked for with the storefront's key, and kept", async () => {
    const reader = createPagesReader(settings);
    expect(await reader.getPages()).toEqual(saved);
    expect(await reader.getPages()).toEqual(saved);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [URL | string, RequestInit];
    expect(new URL(url).pathname).toBe("/store/site-pages");
    expect(new Headers(init.headers).get("x-publishable-api-key")).toBe("pk_test");
  });

  it("are none while the backend has never answered, or not as agreed: no old words of a policy", async () => {
    for (const answer of [
      () => Promise.reject(new TypeError("fetch failed")),
      () => Promise.resolve(json({ ...saved, seller: undefined })),
    ]) {
      fetchMock.mockImplementation(answer);
      expect(await createPagesReader(settings).getPages()).toBeNull();
    }
    expect(console.error).toHaveBeenCalledTimes(2);
  });

  it("are the last good ones once the backend stops answering", async () => {
    const reader = createPagesReader({ ...settings, catalogCacheSeconds: 0 });
    await reader.getPages();
    fetchMock.mockImplementation(() => Promise.reject(new TypeError("fetch failed")));
    expect(await reader.getPages()).toEqual(saved);
    await vi.waitFor(() => {
      expect(console.error).toHaveBeenCalledOnce();
    });
    expect(await reader.getPages()).toEqual(saved);
  });
});

describe("the fees the delivery page lists", () => {
  it("are kept between visits, and none while they can't be read", async () => {
    vi.stubEnv("SITE_URL", "https://shop.example");
    for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
    fetchMock.mockImplementation(() => Promise.resolve(new Response("{}", { status: 500 })));
    expect(await createPagesReader(settings).getFees()).toBeNull();
    fetchMock.mockClear();
    fetchMock.mockImplementation(() => Promise.resolve(json({ fees: testFees() })));
    const reader = createPagesReader(settings);
    expect(await reader.getFees()).toEqual(testFees());
    expect(await reader.getFees()).toEqual(testFees());
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("a page's address", () => {
  it("is found for each of the nine, and for nothing else", () => {
    expect(Object.values(pagePaths).map(pageAt)).toEqual(pageParts);
    for (const path of ["/help/returns/x", "/help/", "/help/refunds", "/privacy/"]) {
      expect(pageAt(path)).toBeUndefined();
    }
  });
});
