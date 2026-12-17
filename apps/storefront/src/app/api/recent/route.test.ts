// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CardProduct } from "@/components/catalogue/ProductCard";
import { backendEnv, storeApi } from "@/test/categories";

// T125, research R14, FR-043: the cards of the pieces a shopper opened last.
beforeEach(() => {
  vi.resetModules(); // a server that has just started
  vi.stubEnv("SITE_URL", "https://shop.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
  vi.stubGlobal("fetch", storeApi);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function ask(query: string) {
  const { GET } = await import("./route");
  const response = await GET(new Request(`https://shop.example/api/recent?${query}`));
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
  const cards = (await response.json()) as CardProduct[] | null;
  return { status: response.status, names: cards?.map((card) => card.name) };
}

describe("GET /api/recent", () => {
  it("gives the pieces as cards, in the order asked, without those the shop does not show", async () => {
    const ids = "prod_siwa-bookcase,prod_gone,prod_nile-sofa";
    expect(await ask(`locale=en&ids=${ids}`)).toEqual({
      status: 200,
      names: ["Siwa bookcase", "Nile sofa"],
    });
    expect((await ask(`locale=ar&ids=${ids}`)).names).toEqual(["مكتبة سيوة", "كنبة النيل"]);
  });

  it("looks at eight ids at most", async () => {
    const eight = Array.from({ length: 8 }, (_, i) => `prod_${String(i)}`).join(",");
    expect((await ask(`locale=en&ids=${eight},prod_nile-sofa`)).names).toEqual([]);
  });

  it.each(["locale=en", "locale=en&ids="])("has none for %s", async (query) => {
    expect(await ask(query)).toEqual({ status: 200, names: [] });
  });

  it("refuses a language the site does not have", async () => {
    expect((await ask("locale=fr&ids=prod_nile-sofa")).status).toBe(400);
    expect((await ask("ids=prod_nile-sofa")).status).toBe(400);
  });

  it("has none while the catalogue has never been read", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect(await ask("locale=en&ids=prod_nile-sofa")).toEqual({ status: 200, names: [] });
  });
});
