import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "@jest/globals";
import { STARTING_CATEGORIES } from "../categories";
import { PLACEHOLDER_CATEGORIES, starting } from "../placeholder-catalogue";

// T158, D6 (shop structure A), data-model.md D2 and D3.
const startingHandles = new Set(STARTING_CATEGORIES.map((c) => c.handle));
const filled = PLACEHOLDER_CATEGORIES.filter((p) => p.newChild === null);
const children = PLACEHOLDER_CATEGORIES.filter((p) => p.newChild !== null);
const texts = PLACEHOLDER_CATEGORIES.flatMap((p) => [p.name, p.caption, p.photo.alt]);
const photos = join(__dirname, "..", "photos");

describe("placeholder catalogue", () => {
  it("fills in every starting category except the Furniture and Tableware groups", () => {
    expect(filled.map((p) => p.handle).sort()).toEqual(
      [...startingHandles].filter((h) => h !== "furniture" && h !== "tableware").sort(),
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

  it("adds the child categories of shop structure A under starting categories (D6)", () => {
    expect(children.map((p) => [p.newChild?.parentHandle, p.handle, p.homeSection])).toEqual([
      ["living", "bookcases", "storage"],
      ["entrance", "shoe-cabinets", "storage"],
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
    for (const p of children)
      expect(startingHandles.has(p.newChild?.parentHandle ?? "")).toBe(true);
  });

  it("uses new, unique handles of a-z, 0-9 and dashes for the child categories", () => {
    const handles = PLACEHOLDER_CATEGORIES.map((p) => p.handle);
    expect(new Set(handles).size).toBe(handles.length);
    for (const p of children) {
      expect(p.handle).toMatch(/^[a-z0-9-]+$/);
      expect(startingHandles.has(p.handle)).toBe(false);
    }
  });

  it("ranks the children of each parent 0, 1, 2 … with no gaps or repeats", () => {
    const parents = new Set(children.map((p) => p.newChild?.parentHandle));
    for (const parent of parents) {
      const ranks = children
        .filter((p) => p.newChild?.parentHandle === parent)
        .map((p) => p.newChild?.rank);
      expect(ranks).toEqual(ranks.map((_, i) => i));
    }
  });

  it("gives each a photo from the photos folder, and uses every photo there once", () => {
    const files = PLACEHOLDER_CATEGORIES.map((p) => p.photo.file);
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
