import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// data-model.md `Copy catalogue.Rules`, FR-020, SC-006.
const dir = join(__dirname, "../../messages");
const files = ["en.json", "ar.json"] as const;

type Tree = { [key: string]: string | Tree };

function load(name: string): Tree {
  return JSON.parse(readFileSync(join(dir, name), "utf8")) as Tree;
}

function entries(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === "string" ? [[path, value] as [string, string]] : entries(value, path);
  });
}

describe.each(files)("messages/%s", (file) => {
  const values = entries(load(file));

  it("has no empty values", () => {
    expect(values.filter(([, v]) => v.trim() === "").map(([k]) => k)).toEqual([]);
  });

  it("never mentions Cairo", () => {
    const hits = values.filter(([, v]) => /cairo|القاهرة/i.test(v)).map(([k]) => k);
    expect(hits).toEqual([]);
  });

  it("never writes a price into text (prices are numbers formatted by formatPrice)", () => {
    const price = /EGP\s*\d|\d[\d,.]*\s*(ج\.م|جنيه)/;
    expect(values.filter(([, v]) => price.test(v)).map(([k]) => k)).toEqual([]);
  });
});

// US2: both languages have the same keys and the same placeholders.
describe("English and Arabic messages", () => {
  const en = new Map(entries(load("en.json")));
  const ar = new Map(entries(load("ar.json")));

  it("have identical key sets", () => {
    expect([...ar.keys()].sort()).toEqual([...en.keys()].sort());
  });

  it("use the same placeholders and tags", () => {
    const args = (v: string) =>
      [...new Set([...v.matchAll(/\{(\w+)|<\/?(\w+)>/g)].map((m) => m[1] ?? `<${m[2]}>`))].sort();
    const mismatched = [...en].filter(([k, v]) => {
      const other = ar.get(k);
      return other !== undefined && JSON.stringify(args(v)) !== JSON.stringify(args(other));
    });
    expect(mismatched.map(([k]) => k)).toEqual([]);
  });
});
