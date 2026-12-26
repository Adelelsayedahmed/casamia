// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// T143, FR-042: the storefront keeps no list of categories of its own; they come from the backend
// (src/lib/catalog/navigation.ts). The starting categories (data-model.md, the backend's seed) and
// the examples from shop structure A may appear in tests and test data only.
const handles = [
  "furniture",
  "mattresses",
  "tableware",
  "textiles",
  "decor",
  "living",
  "bedroom",
  "dining",
  "entrance",
  "outdoor",
  "bookcases",
  "shoe-cabinets",
  "dinnerware",
  "serveware",
  "glassware",
];
const names = [
  "Furniture",
  "Mattresses",
  "Tableware",
  "Textiles",
  "Decor",
  "Living",
  "Bedroom",
  "Dining",
  "Entrance",
  "Outdoor",
  "Bookcases",
  "Shoe cabinets",
  "الأثاث",
  "المراتب",
  "أدوات المائدة",
  "المفروشات",
  "الديكور",
  "المعيشة",
  "غرفة النوم",
  "السفرة",
  "المدخل",
  "الخارجي",
];

const src = new URL("..", import.meta.url).pathname;
// The words the site starts with, moved to a package the backend reads too (feature 005).
const startingWords = new URL("../../../../packages/site-content/src/start.ts", import.meta.url)
  .pathname;

/** Every source file the site ships: code and messages, without tests and test data. */
function shipped(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return path === join(src, "test") ? [] : shipped(path);
    return /\.(tsx?|json)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

describe("the storefront's source", () => {
  it("has no category handle or name as a string of its own", () => {
    const found = [...shipped(src), startingWords].flatMap((file) => {
      const text = readFileSync(file, "utf8");
      return [...handles, ...names]
        .filter((word) => [`"${word}"`, `'${word}'`, `\`${word}\``].some((q) => text.includes(q)))
        .map((word) => `${relative(src, file)}: ${word}`);
    });
    expect(found).toEqual([]);
  });

  it("looks at the files that once held the list", () => {
    const files = shipped(src).map((file) => relative(src, file));
    expect(files).toContain("content/source.ts");
    expect(readFileSync(startingWords, "utf8")).toContain("export const homeContent");
    expect(files).toContain("messages/en.json");
    expect(files).not.toContain("test/categories.ts");
  });
});
