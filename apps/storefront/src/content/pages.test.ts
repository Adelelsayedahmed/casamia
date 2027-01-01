// @vitest-environment node
import { pageParts, pagePaths } from "@casamia/site-content";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storePages } from "@/test/categories";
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

  it("are the words they started with while the backend has never answered, or not as agreed", async () => {
    for (const answer of [
      () => Promise.reject(new TypeError("fetch failed")),
      () => Promise.resolve(json({ ...saved, pages: {} })),
    ]) {
      fetchMock.mockImplementation(answer);
      expect(await createPagesReader(settings).getPages()).toEqual(storePages());
    }
    expect(console.error).toHaveBeenCalledTimes(2);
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
