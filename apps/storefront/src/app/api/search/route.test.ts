// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SearchAnswer } from "@/components/search/answer";
import { backendEnv, storeApi } from "@/test/categories";

// T097, research R4: the pieces the search panel shows while the shopper types.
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
  const response = await GET(new Request(`https://shop.example/api/search?${query}`));
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(response.headers.get("x-robots-tag")).toBe("noindex");
  return { status: response.status, answer: (await response.json()) as SearchAnswer };
}

describe("GET /api/search", () => {
  it("gives the first pieces as cards, with how many match", async () => {
    const { status, answer } = await ask("locale=en&q=sofa");
    expect(status).toBe(200);
    expect(answer.total).toBe(2);
    expect(answer.pieces).toEqual([
      {
        handle: "nile-sofa",
        name: "Nile sofa",
        materialLine: "Bouclé on solid oak",
        photo: {
          url: "http://localhost:9000/static/nile-sofa.jpg",
          alt: "A cream sofa by a window",
        },
        price: { priceEgp: 68_000, regularPriceEgp: 68_000, onSale: false },
      },
      expect.objectContaining({ handle: "zamalek-sofa" }),
    ]);
  });

  it("answers in the page's language", async () => {
    const { answer } = await ask(`locale=ar&q=${encodeURIComponent("كنبه النيل")}`);
    expect(answer.pieces.map((p) => p.name)).toEqual(["كنبة النيل"]);
  });

  it("never gives more than five", async () => {
    const { storeApiWith } = await import("@/test/categories");
    const { testProducts } = await import("@/test/products");
    const [first] = testProducts;
    vi.stubGlobal(
      "fetch",
      storeApiWith(
        Array.from({ length: 7 }, (_, i) => ({
          ...(first as (typeof testProducts)[number]),
          handle: `sofa-${String(i)}`,
        })),
      ),
    );
    const { answer } = await ask("locale=en&q=sofa");
    expect(answer.total).toBe(7);
    expect(answer.pieces).toHaveLength(5);
  });

  it.each(["locale=en&q=", "locale=en&q=!!", "locale=en", "locale=en&q=wardrobe"])(
    "finds nothing for %s",
    async (query) => {
      expect(await ask(query)).toEqual({ status: 200, answer: { total: 0, pieces: [] } });
    },
  );

  it("refuses a language the site does not have", async () => {
    expect((await ask("locale=fr&q=sofa")).status).toBe(400);
    expect((await ask("q=sofa")).status).toBe(400);
  });

  it("says it cannot search while the catalogue has never been read", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    expect((await ask("locale=en&q=sofa")).status).toBe(503);
    expect(console.error).toHaveBeenCalled();
  });
});
