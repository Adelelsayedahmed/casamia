// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import {
  CATEGORY_FIELDS,
  categoryPath,
  COLLECTION_FIELDS,
  createCatalog,
  getNavCategories,
  getNavCollections,
  type NavCategory,
  sectionCards,
} from "./navigation.ts";

// T141, research R11, data-model.md "Saved catalogue copy", contracts/store-api.md.
const settings = {
  medusaBackendUrl: "http://backend.test:9000",
  medusaPublishableKey: "pk_test",
  catalogCacheSeconds: 300,
};

interface StoreCategory {
  id: string;
  handle: string;
  name: string;
  description: string | null;
  rank: number;
  parent_category_id: string | null;
  metadata: Record<string, unknown> | null;
  category_image?: { url: string; alt_en: string; alt_ar: string } | null;
}

const category = (fields: Partial<StoreCategory> & { id: string }): StoreCategory => ({
  handle: fields.id,
  name: fields.id,
  description: "",
  rank: 0,
  parent_category_id: null,
  metadata: null,
  ...fields,
});

const photo = {
  url: "https://files.example.test/living.jpg",
  alt_en: "A linen sofa",
  alt_ar: "كنبة من الكتان",
};

// Shuffled on purpose: the storefront orders by rank and does not trust the response's order.
const flatList: StoreCategory[] = [
  category({ id: "decor", name: "Decor", rank: 2, metadata: { home_section: "textiles_decor" } }),
  category({ id: "bedroom", name: "Bedroom", rank: 1, parent_category_id: "furniture" }),
  category({
    id: "living",
    name: "Living",
    rank: 0,
    parent_category_id: "furniture",
    description: "Sofas, armchairs, TV units",
    metadata: { home_section: "rooms" },
    category_image: photo,
  }),
  category({ id: "furniture", name: "Furniture", rank: 0, description: null }),
  category({ id: "mattresses", name: "Mattresses", rank: 1, metadata: { home_section: "sofa" } }),
  category({
    id: "bookcases",
    name: "Bookcases",
    parent_category_id: "living",
    metadata: { home_section: "storage" },
    category_image: null,
  }),
  // Its parent is hidden in the admin, so the Store API leaves the parent out: so does the site.
  category({ id: "lost", name: "Lost", parent_category_id: "hidden-group" }),
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** The Store API's answer, with its total; `list` may break the contract on purpose. */
const answer = (list: unknown, count = Array.isArray(list) ? list.length : 0) =>
  json({ product_categories: list, count, offset: 0, limit: 100 });

/** A backend that never answers; the request ends only when the storefront gives up on it. */
const silence = (_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("The operation was aborted.", "AbortError"));
    });
  });

/** Lets a check that runs after a visit finish. */
const settle = () => vi.advanceTimersByTimeAsync(0);

const handles = (list: NavCategory[]): unknown[] =>
  list.map((c) => (c.children.length > 0 ? [c.handle, handles(c.children)] : c.handle));

let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;
let errorLog: MockInstance<typeof console.error>;

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-12T10:00:00Z") });
  fetchMock = vi.fn<typeof fetch>(() => Promise.resolve(answer(flatList)));
  vi.stubGlobal("fetch", fetchMock);
  errorLog = vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const request = (call = 0) => {
  const [input, init] = fetchMock.mock.calls[call] ?? [];
  // The SDK always asks with a URL object.
  return { url: new URL(input as URL), headers: new Headers(init?.headers) };
};

describe("createCatalog", () => {
  it("asks the Store API for every category with its photo, with the key and the language", async () => {
    await createCatalog(settings).getNavCategories("ar");

    const { url, headers } = request();
    expect(url.origin + url.pathname).toBe("http://backend.test:9000/store/product-categories");
    expect(url.searchParams.get("fields")).toBe(CATEGORY_FIELDS);
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("offset")).toBe("0");
    expect(url.searchParams.get("order")).toBe("id");
    expect(headers.get("x-publishable-api-key")).toBe("pk_test");
    expect(headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it("asks in English for the English site", async () => {
    await createCatalog(settings).getNavCategories("en");
    expect(request().headers.get("x-medusa-locale")).toBe("en-US");
  });

  it("builds the tree from the flat list, each level by rank, leaving out orphans", async () => {
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(handles(tree)).toEqual([
      ["furniture", [["living", ["bookcases"]], "bedroom"]],
      "mattresses",
      "decor",
    ]);
  });

  it("gives each category its caption, photo, alt text and homepage section", async () => {
    const tree = await createCatalog(settings).getNavCategories("en");
    const [furniture] = tree;
    const living = furniture?.children[0];
    expect(living).toMatchObject({
      id: "living",
      handle: "living",
      name: "Living",
      caption: "Sofas, armchairs, TV units",
      imageUrl: photo.url,
      imageAlt: "A linen sofa",
      homeSection: "rooms",
      rank: 0,
      productCount: 0,
    });
    expect(furniture).toMatchObject({ caption: null, imageUrl: null, imageAlt: "Furniture" });
  });

  it("uses the Arabic alt text on the Arabic site, and the name when the photo has none", async () => {
    const withoutArabicAlt = { ...photo, alt_ar: "" };
    fetchMock.mockResolvedValueOnce(
      answer([
        category({ id: "living", name: "المعيشة", category_image: photo }),
        category({ id: "dining", name: "السفرة", rank: 1, category_image: withoutArabicAlt }),
      ]),
    );
    const [living, dining] = await createCatalog(settings).getNavCategories("ar");
    expect(living?.imageAlt).toBe("كنبة من الكتان");
    expect(dining?.imageAlt).toBe("السفرة");
  });

  it("ignores a homepage section the site does not have", async () => {
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(tree.find((c) => c.handle === "mattresses")?.homeSection).toBeNull();
    expect(tree.find((c) => c.handle === "decor")?.homeSection).toBe("textiles_decor");
  });

  it("reads the copy again in the background every 4 minutes, and no visit waits for it", async () => {
    const catalog = createCatalog(settings);
    await catalog.getNavCategories("en");
    await vi.advanceTimersByTimeAsync(239_999);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const renamed = flatList.map((c) => (c.id === "living" ? { ...c, name: "Lounge" } : c));
    fetchMock.mockResolvedValue(answer(renamed));
    await vi.advanceTimersByTimeAsync(1);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // The next visit gets the new copy without asking the backend itself.
    expect((await catalog.getNavCategories("en"))[0]?.children[0]?.name).toBe("Lounge");
    expect(fetchMock).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(240_000);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("keeps one copy for each language", async () => {
    const catalog = createCatalog(settings);
    await catalog.getNavCategories("en");
    await catalog.getNavCategories("ar");
    await catalog.getNavCategories("en");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reads again every 4/5 of CATALOG_CACHE_SECONDS", async () => {
    const catalog = createCatalog({ ...settings, catalogCacheSeconds: 2 });
    await catalog.getNavCategories("en");
    await vi.advanceTimersByTimeAsync(1_599);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("reads again at most once a second in the background, however short the setting", async () => {
    const catalog = createCatalog({ ...settings, catalogCacheSeconds: 0 });
    await catalog.getNavCategories("en");
    await vi.advanceTimersByTimeAsync(999);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("serves the last good copy, however old, when the backend fails", async () => {
    const catalog = createCatalog(settings);
    const fresh = await catalog.getNavCategories("en");
    vi.advanceTimersByTime(24 * 60 * 60_000);
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));

    expect(await catalog.getNavCategories("en")).toEqual(fresh);
  });

  it("leaves the categories out when the backend fails before any good copy", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    expect(await createCatalog(settings).getNavCategories("en")).toEqual([]);
  });

  it("counts an error answer as a failure", async () => {
    fetchMock.mockResolvedValueOnce(json({ message: "Internal error" }, 500));
    expect(await createCatalog(settings).getNavCategories("en")).toEqual([]);
  });

  it("counts an answer that does not match the contract as a failure", async () => {
    const catalog = createCatalog(settings);
    const fresh = await catalog.getNavCategories("en");
    vi.advanceTimersByTime(300_000);
    fetchMock.mockResolvedValueOnce(json({ product_categories: flatList })); // no count

    expect(await catalog.getNavCategories("en")).toEqual(fresh);
    fetchMock.mockResolvedValueOnce(json({ categories: [] }));
    expect(await createCatalog(settings).getNavCategories("en")).toEqual([]);
  });

  it("gives up on a backend that does not answer within 2.5 seconds", async () => {
    fetchMock.mockImplementation(silence);
    const pending = createCatalog(settings).getNavCategories("en");
    await vi.advanceTimersByTimeAsync(2_499);
    expect(errorLog).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    expect(await pending).toEqual([]);
    expect(errorLog).toHaveBeenCalledTimes(1);
  });

  it("logs a failure once, then not again until the backend answers", async () => {
    const catalog = createCatalog(settings);
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await catalog.getNavCategories("en");
    await catalog.getNavCategories("ar");
    await catalog.getNavCategories("en");
    await settle();
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).toContain("categories");

    // The backend answers again: the read a visit starts brings a good copy.
    fetchMock.mockResolvedValue(answer(flatList));
    await catalog.getNavCategories("en");
    await settle();
    expect(await catalog.getNavCategories("en")).not.toEqual([]);
    // A new outage, found by a background read, is logged again.
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await vi.advanceTimersByTimeAsync(240_000);
    expect(errorLog).toHaveBeenCalledTimes(2);
  });

  it("while the backend hangs, visits get the copy at once and one request at a time checks it", async () => {
    const catalog = createCatalog(settings);
    const fresh = await catalog.getNavCategories("en");
    fetchMock.mockImplementation(silence);

    // The background read starts and hangs; visits do not wait for it.
    await vi.advanceTimersByTimeAsync(240_000);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await catalog.getNavCategories("en")).toBe(fresh);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // It gives up after 2.5 s, and the outage is logged once.
    await vi.advanceTimersByTimeAsync(2_500);
    expect(errorLog).toHaveBeenCalledTimes(1);

    // Past 5 minutes the copy is late: visits still get it at once, and one read checks.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(await catalog.getNavCategories("en")).toBe(fresh);
    expect(await catalog.getNavCategories("en")).toBe(fresh);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(errorLog).toHaveBeenCalledTimes(1);
  });

  it("once the backend answers again, the next background read brings the new copy", async () => {
    const catalog = createCatalog(settings);
    await catalog.getNavCategories("en");
    fetchMock.mockRejectedValueOnce(new TypeError("fetch failed"));
    await vi.advanceTimersByTimeAsync(240_000);

    const renamed = flatList.map((c) => (c.id === "living" ? { ...c, name: "Lounge" } : c));
    fetchMock.mockResolvedValue(answer(renamed));
    expect((await catalog.getNavCategories("en"))[0]?.children[0]?.name).toBe("Living");
    await vi.advanceTimersByTimeAsync(240_000);
    expect((await catalog.getNavCategories("en"))[0]?.children[0]?.name).toBe("Lounge");
  });

  it("started while the backend fails, it leaves the categories out at once after the first try", async () => {
    const catalog = createCatalog(settings);
    fetchMock.mockImplementation(silence);
    const first = catalog.getNavCategories("ar");
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await first).toEqual([]);

    expect(await catalog.getNavCategories("ar")).toEqual([]);
    expect(await catalog.getNavCategories("en")).toEqual([]);
    await settle();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("leaves out a category that does not match, with the categories inside it, and logs it", async () => {
    const broken = flatList.map((c) => (c.id === "furniture" ? { ...c, name: 5 } : c));
    fetchMock.mockResolvedValueOnce(answer(broken));
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(handles(tree)).toEqual(["mattresses", "decor"]);
    expect(errorLog).toHaveBeenCalledTimes(1);
    expect(String(errorLog.mock.calls[0]?.[0])).toContain("does not match what the site reads");
    expect(errorLog.mock.calls[0]?.[1]).toMatchObject({ id: "furniture" });
  });

  it("reads the next pages until it has every category the backend shows", async () => {
    fetchMock
      .mockResolvedValueOnce(answer(flatList.slice(0, 4), flatList.length))
      .mockResolvedValueOnce(answer(flatList.slice(4), flatList.length));
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(handles(tree)).toEqual([
      ["furniture", [["living", ["bookcases"]], "bedroom"]],
      "mattresses",
      "decor",
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(request(1).url.searchParams.get("offset")).toBe("4");
    expect(errorLog).not.toHaveBeenCalled();
  });

  it("stops at an empty page, should the backend's count promise more", async () => {
    fetchMock.mockResolvedValueOnce(answer(flatList, 120)).mockResolvedValueOnce(answer([], 120));
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(handles(tree)).toHaveLength(3);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("asks once for visits that come at the same time", async () => {
    const catalog = createCatalog(settings);
    const [one, two] = await Promise.all([
      catalog.getNavCategories("en"),
      catalog.getNavCategories("en"),
    ]);
    expect(two).toBe(one);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("getNavCategories", () => {
  it("reads the settings once and keeps one catalogue for the whole server", async () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://backend.test:9000/");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    vi.stubEnv("CATALOG_CACHE_SECONDS", "");

    const tree = await getNavCategories("en");
    expect(handles(tree)[0]).toEqual(["furniture", [["living", ["bookcases"]], "bedroom"]]);
    expect(request().url.origin).toBe("http://backend.test:9000");
    await getNavCategories("en");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });
});

describe("sectionCards", () => {
  it("finds a section's categories at any depth, with their shared parent", async () => {
    const tree = await createCatalog(settings).getNavCategories("en");
    const rooms = sectionCards(tree, "rooms");
    expect(rooms.cards.map((c) => c.handle)).toEqual(["living"]);
    expect(rooms.parent?.handle).toBe("furniture");

    const storage = sectionCards(tree, "storage");
    expect(storage.cards.map((c) => c.handle)).toEqual(["bookcases"]);
    expect(storage.parent?.handle).toBe("living");
  });

  it("names no parent for top-level cards or cards from different places", async () => {
    const tree = await createCatalog(settings).getNavCategories("en");
    expect(sectionCards(tree, "textiles_decor").parent).toBeNull();
    expect(sectionCards(tree, "table")).toEqual({ cards: [], parent: null });
    const [furniture, mattresses] = tree as [NavCategory, NavCategory];
    const mixed = [
      { ...furniture, children: [{ ...mattresses, homeSection: "rooms" as const }] },
      { ...mattresses, homeSection: "rooms" as const },
    ];
    expect(sectionCards(mixed, "rooms").parent).toBeNull();
  });
});

// T041, contracts/store-api.md "Collections", data-model.md D12: hidden ones dropped, the rest by
// `metadata.rank` (missing → end, then the name), the photo from the category_media link.
describe("categoryPath", () => {
  const at = (id: string, children: NavCategory[] = []) => ({ id, children }) as NavCategory;
  const tree = [
    at("furniture", [at("bedroom"), at("living", [at("bookcases")])]),
    at("tableware", [at("dinnerware")]),
  ];
  const path = (...ids: string[]) => categoryPath(tree, ids).map((c) => c.id);

  it("goes from the top group down to the product's category", () => {
    expect(path("bookcases")).toEqual(["furniture", "living", "bookcases"]);
    expect(path("tableware")).toEqual(["tableware"]);
  });

  it("goes to the deepest one when the product is also in a category above it", () => {
    expect(path("furniture", "living")).toEqual(["furniture", "living"]);
  });

  it("takes the first branch of a product in several, and is empty for one in none", () => {
    expect(path("dinnerware", "living")).toEqual(["furniture", "living"]);
    expect(path("hidden")).toEqual([]);
  });
});

describe("collections", () => {
  const picture = {
    url: "https://files.example.test/picked.jpg",
    alt_en: "An oak armchair",
    alt_ar: "فوتيه من البلوط",
  };
  // Shuffled on purpose, as the categories.
  const collections = [
    { id: "pcol_b", handle: "b-summer", title: "Summer", metadata: null },
    { id: "pcol_hidden", handle: "old", title: "Old", metadata: { hidden: true, rank: 0 } },
    {
      id: "pcol_picked",
      handle: "picked-for-you",
      title: "Picked for you",
      metadata: { home_section: "picked_for_you", rank: 0 },
      category_image: picture,
    },
    { id: "pcol_a", handle: "a-autumn", title: "Autumn", metadata: { rank: "first" } },
    {
      id: "pcol_2",
      handle: "linen",
      title: "Linen",
      metadata: { rank: 2, hidden: false, home_section: "large_photo" },
    },
    { id: "pcol_bad", handle: "", title: "No handle", metadata: null },
  ];
  const collectionsAnswer = (list: unknown[], count = list.length) =>
    json({ collections: list, count, offset: 0, limit: 100 });

  beforeEach(() => {
    fetchMock.mockImplementation(() => Promise.resolve(collectionsAnswer(collections)));
  });

  it("asks the Store API for every collection with its photo, in the visitor's language", async () => {
    await createCatalog(settings).getNavCollections("ar");
    const { url, headers } = request();
    expect(url.origin + url.pathname).toBe("http://backend.test:9000/store/collections");
    expect(url.searchParams.get("fields")).toBe(COLLECTION_FIELDS);
    expect(url.searchParams.get("limit")).toBe("100");
    expect(url.searchParams.get("order")).toBe("id");
    expect(headers.get("x-medusa-locale")).toBe("ar-EG");
  });

  it("drops hidden ones and orders the rest by place, then name; logs one that does not match", async () => {
    const list = await createCatalog(settings).getNavCollections("en");
    expect(list.map((c) => c.handle)).toEqual(["picked-for-you", "linen", "a-autumn", "b-summer"]);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining("A collection from the backend does not match"),
      collections[5],
      expect.any(Array),
    );
  });

  it("gives each its photo and alt text in the visitor's language, and marks its place on the homepage", async () => {
    const [picked, linen] = await createCatalog(settings).getNavCollections("ar");
    expect(picked).toEqual({
      id: "pcol_picked",
      handle: "picked-for-you",
      name: "Picked for you",
      imageUrl: picture.url,
      imageAlt: "فوتيه من البلوط",
      homeSection: "picked_for_you",
    });
    expect(linen).toMatchObject({ imageUrl: null, imageAlt: "Linen", homeSection: "large_photo" });
    const [english] = await createCatalog(settings).getNavCollections("en");
    expect(english?.imageAlt).toBe("An oak armchair");
  });

  it("ignores a homepage section it does not know, a category's too (001 D3)", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        collectionsAnswer(
          ["rooms", "carousel", 3].map((home_section, i) => ({
            ...collections[2],
            id: `pcol_${String(i)}`,
            metadata: { home_section },
          })),
        ),
      ),
    );
    const list = await createCatalog(settings).getNavCollections("en");
    expect(list.map((c) => c.homeSection)).toEqual([null, null, null]);
  });

  it("uses the name when the photo has no alt text", async () => {
    fetchMock.mockImplementation(() =>
      Promise.resolve(
        collectionsAnswer([{ ...collections[2], category_image: { ...picture, alt_en: "" } }]),
      ),
    );
    const [picked] = await createCatalog(settings).getNavCollections("en");
    expect(picked?.imageAlt).toBe("Picked for you");
  });

  it("reads the next pages until it has every collection", async () => {
    fetchMock
      .mockImplementationOnce(() => Promise.resolve(collectionsAnswer([collections[0]], 2)))
      .mockImplementationOnce(() => Promise.resolve(collectionsAnswer([collections[3]], 2)));
    const list = await createCatalog(settings).getNavCollections("en");
    expect(list.map((c) => c.handle)).toEqual(["a-autumn", "b-summer"]);
    expect(request(1).url.searchParams.get("offset")).toBe("1");
  });

  it("stops at an empty page, should the backend's count promise more", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(collectionsAnswer([], 5)));
    expect(await createCatalog(settings).getNavCollections("en")).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("leaves the collections out when the backend fails before any good copy, and logs it", async () => {
    fetchMock.mockImplementation(() => Promise.resolve(json({ message: "down" }, 500)));
    expect(await createCatalog(settings).getNavCollections("en")).toEqual([]);
    expect(errorLog).toHaveBeenCalledWith(
      expect.stringContaining("The collections could not be read"),
      expect.anything(),
    );
  });

  it("is read once for the whole server, with the same settings as the categories", async () => {
    vi.stubEnv("SITE_URL", "http://localhost:3000");
    vi.stubEnv("MEDUSA_BACKEND_URL", "http://backend.test:9000/");
    vi.stubEnv("MEDUSA_PUBLISHABLE_KEY", "pk_test");
    vi.stubEnv("CATALOG_CACHE_SECONDS", "");
    const list = await getNavCollections("ar");
    expect(list.map((c) => c.handle)[0]).toBe("picked-for-you");
    await getNavCollections("ar");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllEnvs();
  });
});
