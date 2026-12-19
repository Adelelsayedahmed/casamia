import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { STARTING_CATEGORIES } from "../categories";
import { PLACEHOLDER_CATEGORIES, starting } from "../placeholder-catalogue";
import { PLACEHOLDER_LOOKS } from "../placeholder-looks";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
  PLACEHOLDER_SALE,
  PLACEHOLDER_TAGS,
  SIZE_OPTION,
} from "../placeholder-products";
import { PLACEHOLDER_REVIEWS, SAMPLE_BUYER } from "../placeholder-reviews";

// T158, D6 (shop structure A), data-model.md D2 and D3; T020, the test catalogue of feature 002
// (research R16).
const startingHandles = new Set(STARTING_CATEGORIES.map((c) => c.handle));
const filled = PLACEHOLDER_CATEGORIES.filter((p) => p.newChild === null);
const children = PLACEHOLDER_CATEGORIES.filter((p) => p.newChild !== null);
const texts = [
  ...PLACEHOLDER_CATEGORIES.flatMap((p) => [p.name, p.caption, p.photo.alt]),
  ...PLACEHOLDER_PRODUCTS.flatMap((p) => [
    p.name,
    p.material,
    p.description,
    p.care,
    p.photo.alt,
    ...(p.more ?? []).map((photo) => photo.alt),
    ...p.variants.flatMap((v) => (v.size ? [v.size] : [])),
  ]),
  ...PLACEHOLDER_FABRICS.flatMap((f) => [f.name, f.photo.alt]),
  ...PLACEHOLDER_TAGS.map((t) => t.name),
  ...PLACEHOLDER_COLLECTIONS.flatMap((c) => [c.title, c.photo.alt]),
  ...PLACEHOLDER_LOOKS.flatMap((look) => [look.name, look.photo.alt]),
  SIZE_OPTION,
];
const photos = join(__dirname, "..", "photos");

describe("placeholder catalogue", () => {
  it("fills in every starting category except the Tableware group", () => {
    expect(filled.map((p) => p.handle).sort()).toEqual(
      [...startingHandles].filter((h) => h !== "tableware").sort(),
    );
  });

  it("takes a starting category's names from the seed", () => {
    for (const p of filled) {
      const seeded = STARTING_CATEGORIES.find((c) => c.handle === p.handle);
      expect(p.name).toEqual({ en: seeded?.name, ar: seeded?.nameAr });
    }
  });

  it("refuses a starting category the seed does not have", () => {
    const study = () =>
      starting("study", {
        caption: { en: "Desks and shelves", ar: "مكاتب ورفوف" },
        photo: { file: "study.jpg", alt: { en: "A desk", ar: "مكتب" } },
        homeSection: "rooms",
      });
    expect(study).toThrow('"study" is not a starting category');
  });

  it("adds the child categories, each under a starting one or under Storage (D6)", () => {
    expect(children.map((p) => [p.newChild?.parentHandle, p.handle, p.homeSection])).toEqual([
      ["furniture", "storage", null],
      ["storage", "bookcases", "storage"],
      ["storage", "shoe-cabinets", "storage"],
      ["tableware", "dinnerware", "table"],
      ["tableware", "serveware", "table"],
      ["tableware", "glassware", "table"],
      ["textiles", "cushions", null],
      ["textiles", "throws", null],
      ["textiles", "bed-linen", null],
      ["decor", "mirrors", null],
      ["decor", "lighting", null],
      ["decor", "vases-objects", null],
    ]);
    // A parent is the seed's, or made earlier in the list.
    const known = new Set(startingHandles);
    for (const p of children) {
      expect(known.has(p.newChild?.parentHandle ?? "")).toBe(true);
      known.add(p.handle);
    }
  });

  it("uses new, unique handles of a-z, 0-9 and dashes for the child categories", () => {
    const handles = PLACEHOLDER_CATEGORIES.map((p) => p.handle);
    expect(new Set(handles).size).toBe(handles.length);
    for (const p of children) {
      expect(p.handle).toMatch(/^[a-z0-9-]+$/);
      expect(startingHandles.has(p.handle)).toBe(false);
    }
  });

  it("ranks the children of each parent 0, 1, 2 … with no gaps or repeats, after the seed's", () => {
    const parents = new Set(children.map((p) => p.newChild?.parentHandle));
    for (const parent of parents) {
      const seeded = STARTING_CATEGORIES.filter((c) => c.parentHandle === parent).length;
      const ranks = children
        .filter((p) => p.newChild?.parentHandle === parent)
        .map((p) => p.newChild?.rank);
      expect(ranks).toEqual(ranks.map((_, i) => seeded + i));
    }
  });

  it("gives each category, product, fabric, collection and look a photo from the folder, each used once", () => {
    const files = [
      ...PLACEHOLDER_CATEGORIES.map((p) => p.photo.file),
      ...PLACEHOLDER_PRODUCTS.flatMap((p) =>
        [p.photo, ...(p.more ?? [])].map((photo) => photo.file),
      ),
      ...PLACEHOLDER_FABRICS.map((f) => f.photo.file),
      ...PLACEHOLDER_COLLECTIONS.map((c) => c.photo.file),
      ...PLACEHOLDER_LOOKS.map((look) => look.photo.file),
    ];
    expect(files.sort()).toEqual(readdirSync(photos).sort());
  });

  it("lists each photo in design/PHOTO-SOURCES.md with where it came from (T164)", () => {
    const list = readFileSync(join(__dirname, "../../../../../../design/PHOTO-SOURCES.md"), "utf8");
    const listed = list
      .split("\n")
      .filter((row) => row.includes(" | backend `seed-data/photos/`: "))
      .map((row) => row.split("`")[1]);
    expect(listed.sort()).toEqual(readdirSync(photos).sort());
  });

  it("writes every name, caption and alt text in English and Arabic, short enough to save", () => {
    for (const text of texts) {
      expect(text.en.trim()).not.toBe("");
      expect(text.ar).toMatch(/[؀-ۿ]/);
      expect(text.en.length).toBeLessThanOrEqual(300);
      expect(text.ar.length).toBeLessThanOrEqual(300);
    }
  });

  it("never mentions Cairo", () => {
    for (const text of texts) {
      expect(text.en).not.toMatch(/cairo/i);
      expect(text.ar).not.toMatch(/القاهرة/);
    }
  });
});

describe("test catalogue", () => {
  const categoryHandles = new Set([
    ...STARTING_CATEGORIES.map((c) => c.handle),
    ...PLACEHOLDER_CATEGORIES.map((p) => p.handle),
  ]);
  const tagNames = new Set(PLACEHOLDER_TAGS.map((t) => t.name.en));
  const fabricNames = PLACEHOLDER_FABRICS.map((f) => f.name.en);
  const product = (handle: string) => {
    const found = PLACEHOLDER_PRODUCTS.find((p) => p.handle === handle);
    if (found === undefined) throw new Error(`No product "${handle}"`);
    return found;
  };

  it("has about 30 products, each with a unique handle of a-z, 0-9 and dashes", () => {
    const handles = PLACEHOLDER_PRODUCTS.map((p) => p.handle);
    expect(handles.length).toBeGreaterThanOrEqual(30);
    expect(new Set(handles).size).toBe(handles.length);
    for (const handle of handles) expect(handle).toMatch(/^[a-z0-9-]+$/);
  });

  it("puts every product in a category of the catalogue, but the fabric swatches in none", () => {
    for (const p of PLACEHOLDER_PRODUCTS) {
      if (p.handle === "fabric-swatches") expect(p.category).toBeNull();
      else expect(categoryHandles.has(p.category ?? "")).toBe(true);
    }
    const rooms = new Set(PLACEHOLDER_PRODUCTS.map((p) => p.category));
    for (const handle of ["living", "bedroom", "dining", "entrance", "outdoor", "mattresses"]) {
      expect(rooms.has(handle)).toBe(true);
    }
  });

  it("reviews its own products, saying they are samples: three approved of the Nile sofa, one waiting, one rejected (D15)", () => {
    for (const review of PLACEHOLDER_REVIEWS) {
      expect(product(review.product).handle).toBe(review.product);
      // Reviews are never invented (Adel, 11 Dec 2026): the name and the text say "sample".
      expect(review.display_name).toBe(review.locale === "en" ? "Sample review" : "تقييم تجريبي");
      expect(review.body).toMatch(
        review.locale === "en" ? /^A (longer )?sample review/ : /^تقييم تجريبي/,
      );
      if (review.locale === "ar") expect(review.body).toMatch(/[؀-ۿ]/);
      else expect(review.body).not.toMatch(/[؀-ۿ]/);
      expect(review.body).not.toMatch(/cairo|القاهرة/i);
    }
    const bodies = PLACEHOLDER_REVIEWS.map((review) => review.body);
    expect(new Set(bodies).size).toBe(bodies.length);
    const of = (handle: string) =>
      PLACEHOLDER_REVIEWS.filter((review) => review.product === handle).map((r) => r.status);
    expect(of("nile-sofa").sort()).toEqual([
      "approved",
      "approved",
      "approved",
      "rejected",
      "waiting",
    ]);
    expect(of("marsa-mattress")).toEqual(["approved"]);
    // The storefront's e2e opens the Luxor coffee table as a piece without reviews.
    expect(of("luxor-coffee-table")).toEqual([]);
    expect(SAMPLE_BUYER).toMatch(/@casamia\.test$/);
  });

  it("pins its looks on its own products, on the photo, one of them in several places (D14)", () => {
    for (const look of PLACEHOLDER_LOOKS) {
      expect(categoryHandles.has(look.room)).toBe(true);
      for (const [handle, ...places] of look.pieces) {
        expect(product(handle).handle).toBe(handle);
        expect(places.length).toBeGreaterThan(0);
        for (const side of places.flat()) {
          expect(Number.isInteger(side) && side >= 0 && side <= 1000).toBe(true);
        }
      }
    }
    const several = PLACEHOLDER_LOOKS.flatMap((look) => look.pieces).filter((p) => p.length > 2);
    expect(several.length).toBeGreaterThan(0);
  });

  it("gives every choice a whole-pound price and its sizes in cm", () => {
    for (const p of PLACEHOLDER_PRODUCTS) {
      expect(p.variants.length).toBeGreaterThan(0);
      for (const v of p.variants) {
        expect(Number.isInteger(v.priceEgp) && v.priceEgp > 0).toBe(true);
        for (const side of Object.values(v.dimensions)) expect(side).toBeGreaterThan(0);
        expect(Number.isInteger(v.stock) && v.stock >= 0).toBe(true);
      }
    }
  });

  it("gives every product a lead time of 0–52 weeks and a delivery class (D7)", () => {
    for (const p of PLACEHOLDER_PRODUCTS) {
      expect(Number.isInteger(p.leadTimeWeeks)).toBe(true);
      expect(p.leadTimeWeeks).toBeGreaterThanOrEqual(0);
      expect(p.leadTimeWeeks).toBeLessThanOrEqual(52);
      expect(["parcel", "team"]).toContain(p.delivery);
    }
  });

  it("names each choice once in a product, by size and fabric", () => {
    for (const p of PLACEHOLDER_PRODUCTS) {
      const keys = p.variants.map((v) => `${v.size?.en ?? ""}|${v.fabric ?? ""}`);
      expect(new Set(keys).size).toBe(keys.length);
      for (const v of p.variants) expect(v.size !== null || v.fabric !== null).toBe(true);
    }
  });

  it("offers the sofas in 2 sizes × 3 fabrics, each with its own price", () => {
    for (const handle of ["nile-sofa", "zamalek-sofa", "siwa-sofa"]) {
      const sofa = product(handle);
      expect(new Set(sofa.variants.map((v) => v.size?.en)).size).toBe(2);
      expect([...new Set(sofa.variants.map((v) => v.fabric))]).toEqual(fabricNames);
      expect(new Set(sofa.variants.map((v) => v.priceEgp)).size).toBe(6);
    }
  });

  it("gives the Nuweiba mattress the four standard sizes of contracts/pricing.md", () => {
    expect(
      product("nuweiba-mattress").variants.map((v) => [
        v.dimensions.widthCm,
        v.dimensions.lengthCm,
        v.priceEgp,
      ]),
    ).toEqual([
      [120, 200, 15_000],
      [150, 190, 17_500],
      [160, 200, 20_000],
      [180, 200, 24_000],
    ]);
  });

  it("offers every fabric as a swatch (D16)", () => {
    expect(product("fabric-swatches").variants.map((v) => v.fabric)).toEqual(fabricNames);
  });

  it("has some pieces ready to ship and the rest made to order", () => {
    const stocked = PLACEHOLDER_PRODUCTS.filter((p) => p.variants.some((v) => v.stock > 0));
    expect(stocked.length).toBeGreaterThan(0);
    expect(stocked.length).toBeLessThan(PLACEHOLDER_PRODUCTS.length);
  });

  it("tags products only with the colour and material tags (D10)", () => {
    expect(new Set(PLACEHOLDER_TAGS.map((t) => t.kind))).toEqual(new Set(["colour", "material"]));
    expect(tagNames.size).toBe(PLACEHOLDER_TAGS.length);
    for (const p of PLACEHOLDER_PRODUCTS)
      for (const tag of p.tags) expect(tagNames.has(tag)).toBe(true);
  });

  it("puts products of the catalogue on sale", () => {
    for (const handle of PLACEHOLDER_SALE.handles) expect(product(handle).handle).toBe(handle);
    expect(PLACEHOLDER_SALE.percentOff).toBeGreaterThan(0);
    expect(PLACEHOLDER_SALE.percentOff).toBeLessThan(100);
  });
});
