// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storeProducts } from "@/test/products";
import {
  cardPlace,
  cardSide,
  createLookReader,
  getLooks,
  type Look,
  looksOf,
  looksWith,
} from "./looks.ts";
import type { StoreLook } from "./schema.ts";
import { type CatalogueProduct, toCatalogueProduct } from "./snapshot.ts";

// T116, data-model.md D14, contracts/store-api.md "Looks", FR-042: the looks the shop shows.
const settings = {
  medusaBackendUrl: "http://localhost:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};
const catalogue = storeProducts("en").map((p) => toCatalogueProduct(p, "en") as CatalogueProduct);
const pin = (x: number, y: number, productId: string) => ({ x, y, productId });
const lake: StoreLook = {
  id: "look_lake",
  name: "The lakeside living room",
  photoUrl: "http://localhost:9000/static/lake.jpg",
  photoAlt: "A room by a lake",
  pins: [
    pin(165, 750, "prod_siwa-bookcase"),
    pin(495, 700, "prod_nile-sofa"),
    pin(900, 780, "prod_siwa-bookcase"),
    pin(605, 820, "prod_gone"),
  ],
};

describe("looksOf", () => {
  it("gathers the pins of one product into one piece, in the order they were placed", () => {
    const [look] = looksOf([lake], catalogue);
    expect(look).toMatchObject({
      id: "look_lake",
      name: "The lakeside living room",
      photo: { url: lake.photoUrl, alt: "A room by a lake" },
    });
    expect(look?.pieces.map(({ product, places }) => [product.name, places])).toEqual([
      [
        "Siwa bookcase",
        [
          { x: 165, y: 750 },
          { x: 900, y: 780 },
        ],
      ],
      ["Nile sofa", [{ x: 495, y: 700 }]],
    ]);
  });

  it("drops the pins of products the shop does not show, and a look with none left", () => {
    const gone = { ...lake, id: "look_gone", pins: [pin(1, 1, "prod_gone")] };
    expect(looksOf([gone, lake, { ...lake, id: "look_bare", pins: [] }], catalogue)).toHaveLength(
      1,
    );
  });
});

describe("looksWith", () => {
  it("finds the looks a product is in, in the owner's order", () => {
    const other = { ...lake, id: "look_2", pins: [pin(1, 1, "prod_nile-sofa")] };
    const looks = looksOf([lake, other], catalogue);
    const ids = (productId: string) => looksWith(looks, productId).map((look: Look) => look.id);
    expect(ids("prod_nile-sofa")).toEqual(["look_lake", "look_2"]);
    expect(ids("prod_siwa-bookcase")).toEqual(["look_lake"]);
    expect(ids("prod_fayoum-plates")).toEqual([]);
  });
});

describe("cardSide", () => {
  const at = (x: number, y = 700) => ({ x, y });
  it("puts the card where it fits: to the right near the left edge, to the left near the right", () => {
    expect(cardSide(at(0), [at(150)])).toBe("right"); // though it hides a pin
    expect(cardSide(at(1000), [at(850)])).toBe("left");
  });

  it("prefers the side that hides fewer of the other pins, then the right", () => {
    expect(cardSide(at(500), [])).toBe("right");
    expect(cardSide(at(500), [at(600)])).toBe("left");
    expect(cardSide(at(500), [at(600), at(400)])).toBe("right");
    expect(cardSide(at(500), [at(600, 100)])).toBe("right"); // far above the card
    expect(cardSide(at(500, 990), [at(600, 650)])).toBe("left"); // the card is kept up
    expect(cardSide(at(500, 10), [at(600, 300)])).toBe("left"); // and down
  });
});

describe("cardPlace", () => {
  it("opens the card beside its pin, kept within the photo's top and bottom", () => {
    expect(cardPlace({ x: 490, y: 700 }, [])).toEqual({
      left: "calc(49% + 36px)",
      bottom: "max(16px, calc(30% - 140px))",
    });
    expect(cardPlace({ x: 900, y: 90 }, [])).toEqual({
      right: "calc(10% + 36px)",
      top: "max(16px, calc(9% - 140px))",
    });
  });
});

describe("the looks from the backend", () => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
  beforeEach(() => {
    fetchMock = vi.fn<typeof fetch>(() =>
      Promise.resolve(json({ looks: [{ ...lake, categoryId: "pcat_living" }] })),
    );
    vi.stubGlobal("fetch", fetchMock);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("are asked for in the visitor's language", async () => {
    expect(await createLookReader(settings).getStoreLooks("ar")).toEqual([lake]);
    const [input, init] = fetchMock.mock.calls[0] ?? [];
    expect(new URL(input as URL).pathname).toBe("/store/looks");
    expect(new Headers(init?.headers).get("x-medusa-locale")).toBe("ar-EG");
  });

  it.each([
    ["the backend fails", () => json({ message: "down" }, 503)],
    ["the answer does not match the contract", () => json({ looks: [{ name: "Lake" }] })],
    ["a pin is off the photo", () => json({ looks: [{ ...lake, pins: [pin(1001, 0, "p")] }] })],
  ])("are unavailable when %s before any good copy", async (_, answer) => {
    fetchMock.mockImplementation(() => Promise.resolve(answer()));
    expect(await createLookReader(settings).getStoreLooks("en")).toBe("unavailable");
    expect(String(vi.mocked(console.error).mock.calls[0]?.[0])).toContain("looks");
  });

  it("are joined with the shop's own catalogue, read once for the whole server", async () => {
    vi.resetModules();
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://localhost:9000");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    const { storeApi } = await import("@/test/categories");
    const asked: string[] = [];
    vi.stubGlobal("fetch", (input: URL, init?: RequestInit) => {
      asked.push(new URL(input).pathname);
      return storeApi(input, init);
    });
    const { getLooks: get } = await import("./looks.ts");
    expect(get).not.toBe(getLooks);
    const looks = await get("en");
    await get("en");
    expect(looks === "unavailable" ? [] : looks.map((look) => look.name)).toEqual([
      "The green living room",
    ]);
    expect(asked.filter((path) => path === "/store/looks")).toHaveLength(1);
  });

  it("are unavailable while the catalogue has never been read", async () => {
    vi.resetModules();
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://localhost:9000");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        new URL(input as URL).pathname === "/store/looks"
          ? json({ looks: [lake] })
          : json({ message: "down" }, 503),
      ),
    );
    const { getLooks: get } = await import("./looks.ts");
    expect(await get("en")).toBe("unavailable");
  });
});
