// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import { backendEnv, navCategories, storeApi } from "@/test/categories";
import { storeProducts, type TestProduct, testProducts } from "@/test/products";
import type { StoreProduct } from "./schema";
import { searchProducts, searchRooms, type ShopText, wordsOf } from "./search";
import { type CatalogueProduct, toCatalogueProduct } from "./snapshot";

// T096, research R4, SC-005: the words of a search, in English and Arabic.
const shop = (locale: Locale, list: TestProduct[] = testProducts): ShopText => ({
  products: storeProducts(locale, list).map(
    (p: StoreProduct) => toCatalogueProduct(p, locale) as CatalogueProduct,
  ),
  categories: navCategories(locale),
});
/** The handles found on a language's site: the Arabic site also looks in the English texts. */
const found = (locale: Locale, typed: string, list?: TestProduct[]) =>
  searchProducts(
    typed,
    locale === "en" ? [shop("en", list)] : [shop("ar", list), shop("en", list)],
  ).map((p) => p.handle);
const piece = (handle: string, en: string, more: Partial<TestProduct> = {}): TestProduct => ({
  handle,
  title: { en, ar: en },
  category: "decor",
  price: 1_000,
  ...more,
});

describe("wordsOf", () => {
  it.each([
    ["  Nile   SOFA ", ["nile", "sofa"]],
    ["Bouclé", ["boucle"]], // typed without its accent
    ["sofa, 3-seater", ["sofa", "3", "seater"]],
    ["كَنَبَة", ["كنبه"]], // diacritics, ة → ه
    ["كنـــبة", ["كنبه"]], // tatweel
    ["أريكة إطار آخر", ["اريكه", "اطار", "اخر"]], // أ إ آ → ا
    ["مبنى", ["مبني"]], // ى → ي
    ["٢٢٠ سم", ["220", "سم"]], // Arabic-Indic digits
    ["", []],
    ["   ", []],
    ["!? … ـ", []],
  ])("reads %j as %j", (typed, words) => {
    expect(wordsOf(typed)).toEqual(words);
  });
});

describe("searchProducts", () => {
  it.each(["en", "ar"] as const)("finds every piece first by its full name (%s)", (locale) => {
    for (const { handle, title } of testProducts) {
      expect(found(locale, title[locale])[0]).toBe(handle);
      expect(found(locale, title.en)[0]).toBe(handle); // English names on the Arabic site too
    }
  });

  it("finds a piece by its name, its material line or a category it is in", () => {
    expect(found("en", "sofa")).toEqual(["nile-sofa", "zamalek-sofa"]); // the owner's order
    expect(found("ar", "كنبه")).toEqual(["nile-sofa", "zamalek-sofa"]);
    expect(found("en", "velvet")).toEqual(["zamalek-sofa"]);
    expect(found("ar", "قطيفة")).toEqual(["zamalek-sofa"]);
    expect(found("ar", "velvet")).toEqual(["zamalek-sofa"]);
    expect(found("en", "bookcases")).toEqual(["siwa-bookcase"]);
    expect(found("en", "living")).toEqual(["nile-sofa", "zamalek-sofa", "siwa-bookcase"]); // Bookcases is in Living
    expect(found("en", "furniture")).toEqual(["nile-sofa", "zamalek-sofa", "siwa-bookcase"]);
    expect(found("ar", "أدوات المائدة")).toEqual(["fayoum-plates"]);
  });

  it("wants every word, wherever each one is found", () => {
    expect(found("en", "velvet sofa")).toEqual(["zamalek-sofa"]);
    expect(found("en", "living oak")).toEqual(["nile-sofa"]);
    expect(found("ar", "كنبة velvet")).toEqual(["zamalek-sofa"]);
    expect(found("en", "velvet plates")).toEqual([]);
    expect(found("en", "wardrobe")).toEqual([]);
  });

  it("puts a full name first, then names, then the rest, each in the owner's order", () => {
    const list = [
      piece("tray", "Serving tray", { material: { en: "Oak", ar: "Oak" }, rank: 0 }),
      piece("oak-table", "Oak table", { rank: 2 }),
      piece("oak-side", "Side table in oak", { rank: 1 }),
      piece("oak", "Oak", { rank: 3 }),
      piece("vase", "Vase", { material: { en: "Oak base", ar: "Oak base" }, rank: 4 }),
    ];
    expect(found("en", "oak", list)).toEqual(["oak", "oak-side", "oak-table", "tray", "vase"]);
  });

  it("finds nothing for no words at all", () => {
    for (const typed of ["", "  ", "!?", "ـ"]) expect(found("en", typed)).toEqual([]);
  });

  it("finds a piece whose category is not shown, and one the English copy does not have yet", () => {
    const list = [piece("stool", "Stool", { category: "hidden" })];
    expect(found("en", "stool", list)).toEqual(["stool"]);
    expect(
      searchProducts("كنبة النيل", [shop("ar"), { products: [], categories: [] }]).map(
        (p) => p.handle,
      ),
    ).toEqual(["nile-sofa"]);
  });
});

describe("searchRooms", () => {
  it("offers the owner's rooms, in order, or the groups when no category is a room", () => {
    const tree = navCategories("en");
    expect(searchRooms(tree).map((room) => room.name)).toEqual([
      "Living",
      "Bedroom",
      "Dining",
      "Entrance",
      "Outdoor",
    ]);
    expect(searchRooms(tree)[0]).toEqual({ id: "pcat_living", handle: "living", name: "Living" });
    const groups = tree.map((group) => ({ ...group, children: [] }));
    expect(searchRooms(groups).map((group) => group.name)).toEqual(tree.map((g) => g.name));
    expect(searchRooms([])).toEqual([]);
  });
});

describe("findPieces", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("SITE_URL", "https://staging.casamia.example/");
    for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  /** On a server that has just started. */
  const ask = async (locale: Locale, typed: string) =>
    (await (await import("./search")).findPieces(locale, typed)).map((p) => p.name);

  it("looks in the shop's own catalogue, in the page's language and in English", async () => {
    vi.stubGlobal("fetch", storeApi);
    expect(await ask("en", "sofa")).toEqual(["Nile sofa", "Zamalek sofa"]);
    expect(await ask("ar", "Nile")).toEqual(["كنبة النيل"]);
    expect(await ask("en", "كنبة")).toEqual([]);
  });

  it("still searches in Arabic when the English catalogue cannot be read", async () => {
    vi.stubGlobal("fetch", (input: URL, init?: RequestInit) =>
      new Headers(init?.headers).get("x-medusa-locale") === "en-US"
        ? Promise.reject(new TypeError("fetch failed"))
        : storeApi(input, init),
    );
    expect(await ask("ar", "كنبة النيل")).toEqual(["كنبة النيل"]);
  });

  it("fails when the page's own catalogue has never been read, as every shop page does", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("fetch failed")));
    await expect(ask("en", "sofa")).rejects.toThrow("never been read");
  });
});
