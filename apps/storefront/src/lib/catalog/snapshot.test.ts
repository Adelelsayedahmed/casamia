// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import {
  type CatalogueProduct,
  createCatalogueReader,
  getCatalogue,
  PRODUCT_FIELDS,
} from "./snapshot.ts";

// T019, research R3, contracts/store-api.md "Catalogue snapshot", data-model.md "Catalogue
// snapshot" (none → fresh → stale → fresh, per language).
const settings = {
  medusaBackendUrl: "http://backend.test:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};

const REGION = "reg_egypt";
const regions = {
  regions: [
    { id: "reg_usd", currency_code: "usd" },
    { id: REGION, currency_code: "EGP" },
  ],
};

const price = (amount: number, regular = amount, type: string | null = null) => ({
  calculated_amount: amount,
  original_amount: regular,
  calculated_price: { price_list_type: type },
});

/** A Store API product as PRODUCT_FIELDS returns it; tests change the parts they look at. */
const storeProduct = (id: string, fields: Record<string, unknown> = {}) => ({
  id,
  handle: id,
  title: `Product ${id}`,
  material: null,
  description: null,
  created_at: "2026-12-16T10:00:00.000Z",
  thumbnail: null,
  metadata: null,
  collection_id: null,
  images: [
    { id: `${id}-img`, url: `https://files.example.test/${id}.jpg`, rank: 0, metadata: null },
  ],
  categories: [],
  tags: [],
  options: [],
  variants: [
    {
      id: `${id}-v`,
      title: "Default",
      length: null,
      width: null,
      height: null,
      manage_inventory: true,
      allow_backorder: true,
      inventory_quantity: 0,
      options: [],
      images: [],
      calculated_price: price(10_000),
    },
  ],
  product_detail: null,
  ...fields,
});

const nile = storeProduct("prod_nile", {
  handle: "nile-sofa",
  title: "Nile sofa",
  material: " Velvet and solid oak ",
  description: "A deep three-seat sofa.",
  metadata: { rank: 3, note: "kept out" },
  collection_id: "pcol_picked",
  categories: [{ id: "pcat_living" }, { id: "pcat_sofas" }],
  // Out of order on purpose: the photos follow the owner's order in Media.
  images: [
    {
      id: "img_side",
      url: "https://files.example.test/side.jpg",
      rank: 1,
      metadata: { alt_en: "  ", alt_ar: "الكنبة من الجنب" },
    },
    {
      id: "img_front",
      url: "https://files.example.test/front.jpg",
      rank: 0,
      metadata: { alt_en: "Green sofa, front", alt_ar: "كنبة خضراء من الأمام" },
    },
  ],
  tags: [
    { id: "ptag_green", value: "Green", metadata: { kind: "colour" } },
    { id: "ptag_velvet", value: "Velvet", metadata: { kind: "material" } },
    { id: "ptag_sale", value: "Sale", metadata: null },
    { id: "ptag_odd", value: "Striped", metadata: { kind: "pattern" } },
  ],
  options: [
    {
      id: "opt_size",
      title: "Size",
      is_exclusive: true,
      values: [
        { id: "optval_220", value: "220 cm", rank: 0 },
        { id: "optval_250", value: "250 cm" },
      ],
    },
    {
      id: "opt_fabric",
      title: "Fabric",
      is_exclusive: false,
      values: [{ id: "optval_velvet", value: "Velvet", rank: 0 }],
    },
  ],
  variants: [
    {
      id: "var_220",
      title: "220 cm",
      length: 220.5,
      width: 95,
      height: 80,
      manage_inventory: true,
      allow_backorder: true,
      inventory_quantity: 2,
      options: [{ id: "optval_220" }],
      images: [{ id: "img_front" }],
      calculated_price: price(57_800, 68_000, "sale"),
    },
    {
      id: "var_250",
      title: "250 cm",
      length: 250,
      width: 95,
      height: 80,
      manage_inventory: true,
      allow_backorder: true,
      inventory_quantity: 0,
      options: [{ id: "optval_250" }],
      images: [],
      calculated_price: price(74_000),
    },
    {
      id: "var_unpriced",
      title: "280 cm",
      length: 280,
      width: 95,
      height: 80,
      manage_inventory: true,
      allow_backorder: true,
      inventory_quantity: 5,
      options: [],
      images: [{ id: "img_front" }],
      calculated_price: null,
    },
  ],
  product_detail: {
    lead_time_weeks: 6,
    delivery_class: "team",
    care_notes: "Vacuum the cushions weekly.",
  },
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const page = (list: unknown[], count = list.length) =>
  json({ products: list, count, offset: 0, limit: 50 });

/** A backend whose product list is `list`, in pages of the limit the site asks for. */
const backendWith =
  (list: unknown[], count = list.length) =>
  (input: RequestInfo | URL) => {
    const url = new URL(input as URL);
    if (url.pathname === "/store/regions") return Promise.resolve(json(regions));
    const offset = Number(url.searchParams.get("offset"));
    const limit = Number(url.searchParams.get("limit"));
    return Promise.resolve(page(list.slice(offset, offset + limit), count));
  };

/** A backend that never answers; the request ends only when the storefront gives up on it. */
const silence = (_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });

/** Lets a check that runs after a visit finish. */
const settle = () => vi.advanceTimersByTimeAsync(0);

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let errorLog: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-16T10:00:00Z") });
  fetchMock = vi.fn<typeof fetch>(backendWith([nile]));
  vi.stubGlobal("fetch", fetchMock);
  errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const request = (call: number) => {
  const [input, init] = fetchMock.mock.calls[call] ?? [];
  return { url: new URL(input as URL), headers: new Headers(init?.headers) };
};
/** The product list requests, without the region lookups. */
const productRequests = () =>
  fetchMock.mock.calls
    .map((_, i) => request(i))
    .filter((r) => r.url.pathname === "/store/products");

const products = async (locale: "en" | "ar" = "en", reader = createCatalogueReader(settings)) => {
  const catalogue = await reader.getCatalogue(locale);
  if (catalogue === "unavailable") throw new Error("unavailable");
  return catalogue;
};

describe("createCatalogueReader", () => {
  it("asks for the published products in the pound's region, with the key and the language", async () => {
    await products("ar");

    const lookup = request(0);
    expect(lookup.url.origin + lookup.url.pathname).toBe("http://backend.test:9000/store/regions");
    const [list] = productRequests();
    expect(list?.url.searchParams.get("fields")).toBe(PRODUCT_FIELDS);
    expect(list?.url.searchParams.get("region_id")).toBe(REGION);
    expect(list?.url.searchParams.get("limit")).toBe("50");
    expect(list?.url.searchParams.get("offset")).toBe("0");
    expect(list?.url.searchParams.get("order")).toBe("id");
    expect(list?.headers.get("x-publishable-api-key")).toBe("pk_test");
    expect(list?.headers.get("x-medusa-locale")).toBe("ar-EG");
    // The limits a customer sets a size within; the rule's name is for the back office only.
    expect(PRODUCT_FIELDS).toContain("custom_size_rule.length_max_cm");
    expect(PRODUCT_FIELDS).not.toContain("custom_size_rule.name");
  });

  it("builds each product as the pages use it", async () => {
    const [sofa] = await products("en");
    expect(sofa).toEqual<CatalogueProduct>({
      id: "prod_nile",
      handle: "nile-sofa",
      name: "Nile sofa",
      materialLine: "Velvet and solid oak",
      description: "A deep three-seat sofa.",
      careNotes: "Vacuum the cushions weekly.",
      createdAt: "2026-12-16T10:00:00.000Z",
      rank: 3,
      photos: [
        {
          url: "https://files.example.test/front.jpg",
          alt: "Green sofa, front",
          variantIds: ["var_220"],
        },
        // No English text of its own: the product's name.
        { url: "https://files.example.test/side.jpg", alt: "Nile sofa", variantIds: [] },
      ],
      categoryIds: ["pcat_living", "pcat_sofas"],
      collectionId: "pcol_picked",
      // A tag of another kind, or of none, is not a filter.
      tags: [
        { id: "ptag_green", name: "Green", kind: "colour" },
        { id: "ptag_velvet", name: "Velvet", kind: "material" },
      ],
      options: [
        {
          id: "opt_size",
          title: "Size",
          shared: false,
          values: [
            { id: "optval_220", value: "220 cm", rank: 0 },
            { id: "optval_250", value: "250 cm", rank: null },
          ],
        },
        // The shared Fabric option (D9).
        {
          id: "opt_fabric",
          title: "Fabric",
          shared: true,
          values: [{ id: "optval_velvet", value: "Velvet", rank: 0 }],
        },
      ],
      // The choice without a price is left out.
      variants: [
        {
          id: "var_220",
          title: "220 cm",
          optionValueIds: ["optval_220"],
          lengthCm: 220.5,
          widthCm: 95,
          heightCm: 80,
          priceEgp: 57_800,
          regularPriceEgp: 68_000,
          onSale: true,
          readyToShip: true,
          soldOut: false,
        },
        {
          id: "var_250",
          title: "250 cm",
          optionValueIds: ["optval_250"],
          lengthCm: 250,
          widthCm: 95,
          heightCm: 80,
          priceEgp: 74_000,
          regularPriceEgp: 74_000,
          onSale: false,
          readyToShip: false,
          soldOut: false,
        },
      ],
      leadTimeWeeks: 6,
      deliveryClass: "team",
      sizeRule: null,
    });
  });

  it("uses the Arabic photo texts on the Arabic site", async () => {
    const [sofa] = await products("ar");
    expect(sofa?.photos.map((p) => p.alt)).toEqual(["كنبة خضراء من الأمام", "الكنبة من الجنب"]);
  });

  it("gives a product without details or a rank no lead time, delivery by the team and no order", async () => {
    fetchMock.mockImplementation(
      backendWith([
        storeProduct("prod_plain", {
          material: "  ",
          description: "",
          metadata: { rank: 2.5 },
          images: [
            { id: "i", url: "https://files.example.test/i.jpg", rank: 0, metadata: { alt_en: 7 } },
          ],
        }),
      ]),
    );
    expect(await products()).toEqual([
      expect.objectContaining({
        materialLine: null,
        description: null,
        careNotes: null,
        rank: null,
        photos: [
          { url: "https://files.example.test/i.jpg", alt: "Product prod_plain", variantIds: [] },
        ],
        leadTimeWeeks: null,
        deliveryClass: "team",
        sizeRule: null,
      }),
    ]);
  });

  it("gives a product the limits of its custom size rule (US4)", async () => {
    const area = {
      measure: "area",
      length_min_cm: 70,
      length_max_cm: 300,
      width_min_cm: 60,
      width_max_cm: 200,
      height_min_cm: null,
      height_max_cm: null,
    };
    const volume = { ...area, measure: "volume", height_min_cm: 65, height_max_cm: 100 };
    fetchMock.mockImplementation(
      backendWith([
        storeProduct("mattress", { custom_size_rule: area }),
        storeProduct("sofa", { custom_size_rule: volume }),
        storeProduct("lamp", { custom_size_rule: null }),
      ]),
    );
    const sides = { lengthCm: { min: 70, max: 300 }, widthCm: { min: 60, max: 200 } };
    expect((await products()).map((p) => p.sizeRule)).toEqual([
      { ...sides, heightCm: null },
      { ...sides, heightCm: { min: 65, max: 100 } },
      null,
    ]);
  });

  it("shows Ready to ship only for a choice the Workshop keeps stock of and has in stock", async () => {
    const variant = (id: string, manage: boolean, quantity: number | null) => ({
      ...storeProduct("p").variants[0],
      id,
      manage_inventory: manage,
      inventory_quantity: quantity,
    });
    fetchMock.mockImplementation(
      backendWith([
        storeProduct("prod_stock", {
          variants: [
            variant("in-stock", true, 1),
            variant("none-left", true, 0),
            variant("not-counted", false, 4),
            variant("no-quantity", true, null),
          ],
        }),
      ]),
    );
    const [product] = await products();
    expect(product?.variants.map((v) => [v.id, v.readyToShip])).toEqual([
      ["in-stock", true],
      ["none-left", false],
      ["not-counted", false],
      ["no-quantity", false],
    ]);
  });

  it("shows Sold out only for a counted choice with none left that is not made again", async () => {
    const variant = (id: string, manage: boolean, backorder: boolean, quantity: number | null) => ({
      ...storeProduct("p").variants[0],
      id,
      manage_inventory: manage,
      allow_backorder: backorder,
      inventory_quantity: quantity,
    });
    fetchMock.mockImplementation(
      backendWith([
        storeProduct("prod_one_off", {
          variants: [
            variant("none-left", true, false, 0),
            variant("no-quantity", true, false, null),
            variant("one-left", true, false, 1),
            variant("made-again", true, true, 0),
            variant("not-counted", false, false, 0),
          ],
        }),
      ]),
    );
    const [product] = await products();
    expect(product?.variants.map((v) => [v.id, v.soldOut])).toEqual([
      ["none-left", true],
      ["no-quantity", true],
      ["one-left", false],
      ["made-again", false],
      ["not-counted", false],
    ]);
  });

  it("leaves out a product none of whose choices has a price", async () => {
    const unpriced = storeProduct("prod_unpriced");
    const variants = unpriced.variants.map((v) => ({ ...v, calculated_price: null }));
    fetchMock.mockImplementation(backendWith([{ ...unpriced, variants }, nile]));
    expect((await products()).map((p) => p.id)).toEqual(["prod_nile"]);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("leaves out a product that does not match, and logs it", async () => {
    fetchMock.mockImplementation(backendWith([storeProduct("prod_bad", { title: "" }), nile]));
    expect((await products()).map((p) => p.id)).toEqual(["prod_nile"]);
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).toContain("does not match what the site reads");
    expect(errorLog.mock.calls[0]?.[1]).toMatchObject({ id: "prod_bad" });
  });

  it("reads every page of 50 until it has every product the backend shows", async () => {
    const list = Array.from({ length: 120 }, (_, i) =>
      storeProduct(`prod_${String(i).padStart(3, "0")}`),
    );
    fetchMock.mockImplementation(backendWith(list));
    expect(await products()).toHaveLength(120);
    expect(productRequests().map((r) => r.url.searchParams.get("offset"))).toEqual([
      "0",
      "50",
      "100",
    ]);
  });

  it("stops at an empty page, should the backend's count promise more", async () => {
    fetchMock.mockImplementation(backendWith([nile], 75));
    expect(await products()).toHaveLength(1);
    expect(productRequests()).toHaveLength(2);
  });

  it("reads again in the background every 4 minutes, asking for the region only once", async () => {
    const reader = createCatalogueReader(settings);
    await reader.getCatalogue("en");
    await vi.advanceTimersByTimeAsync(239_000);
    expect(productRequests()).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1_000);
    await settle();
    expect(productRequests()).toHaveLength(2);
    expect(fetchMock.mock.calls.length - productRequests().length).toBe(1);
  });

  it("gives each request 2.5 s, so a read of several slow pages still arrives", async () => {
    const backend = backendWith(
      Array.from({ length: 60 }, (_, i) => ({
        ...nile,
        id: `prod_${String(i)}`,
        handle: `piece-${String(i)}`,
      })),
    );
    fetchMock.mockImplementation(
      (input) =>
        new Promise((resolve) => {
          setTimeout(() => {
            resolve(backend(input));
          }, 2_000);
        }),
    );
    const read = createCatalogueReader(settings).getCatalogue("en");
    await vi.advanceTimersByTimeAsync(6_000); // the region, then two pages of 50
    const catalogue = await read;
    expect(catalogue === "unavailable" ? 0 : catalogue.length).toBe(60);
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("keeps one copy for each language", async () => {
    const reader = createCatalogueReader(settings);
    await reader.getCatalogue("en");
    await reader.getCatalogue("ar");
    await reader.getCatalogue("en");
    expect(productRequests().map((r) => r.headers.get("x-medusa-locale"))).toEqual([
      "en-US",
      "ar-EG",
    ]);
  });

  it("serves the last good copy when the backend fails, and logs the outage once", async () => {
    const reader = createCatalogueReader(settings);
    const good = await reader.getCatalogue("en");
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await vi.advanceTimersByTimeAsync(480_000); // two background reads fail
    expect(await reader.getCatalogue("en")).toBe(good);
    expect(await reader.getCatalogue("en")).toBe(good);
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).toContain("catalogue");
  });

  it('says "unavailable" when the backend fails before any good copy', async () => {
    fetchMock.mockResolvedValue(json({ message: "down" }, 503));
    expect(await createCatalogueReader(settings).getCatalogue("en")).toBe("unavailable");
  });

  it("counts an answer that does not match the contract as a failure", async () => {
    fetchMock.mockImplementation((input) =>
      Promise.resolve(
        new URL(input as URL).pathname === "/store/regions" ? json(regions) : json({ items: [] }),
      ),
    );
    expect(await createCatalogueReader(settings).getCatalogue("en")).toBe("unavailable");
    expect(errorLog).toHaveBeenCalledTimes(1);
  });

  it("counts a backend without a region in pounds as a failure", async () => {
    fetchMock.mockResolvedValue(json({ regions: [{ id: "reg_usd", currency_code: "usd" }] }));
    expect(await createCatalogueReader(settings).getCatalogue("en")).toBe("unavailable");
    expect(errorLog.mock.calls[0]?.[1]).toEqual(
      new Error("The backend has no region with prices in EGP."),
    );
    expect(productRequests()).toEqual([]);
  });

  it("while the backend hangs, visits get the last good copy at once and one request checks it", async () => {
    const reader = createCatalogueReader(settings);
    const good = await reader.getCatalogue("en");
    fetchMock.mockImplementation(silence);

    // The background read hangs; a visit meanwhile gets the copy at once.
    await vi.advanceTimersByTimeAsync(240_000);
    const before = fetchMock.mock.calls.length;
    expect(await reader.getCatalogue("en")).toBe(good);
    expect(await reader.getCatalogue("en")).toBe(good);
    await settle();
    expect(fetchMock.mock.calls.length).toBe(before);
    await vi.advanceTimersByTimeAsync(2_500);
    expect(errorLog).toHaveBeenCalledTimes(1);
  });

  it("asks once for visits that come at the same time", async () => {
    const reader = createCatalogueReader(settings);
    const [one, two] = await Promise.all([reader.getCatalogue("en"), reader.getCatalogue("en")]);
    expect(two).toBe(one);
    expect(productRequests()).toHaveLength(1);
  });
});

describe("getCatalogue", () => {
  it("reads the settings once and keeps one catalogue for the whole server", async () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://backend.test:9000/");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    vi.stubEnv("CATALOG_CACHE_SECONDS", "");

    const catalogue = await getCatalogue("en");
    expect(catalogue === "unavailable" ? [] : catalogue.map((p) => p.handle)).toEqual([
      "nile-sofa",
    ]);
    expect(request(0).url.origin).toBe("http://backend.test:9000");
    await getCatalogue("en");
    expect(productRequests()).toHaveLength(1);
    vi.unstubAllEnvs();
  });
});
