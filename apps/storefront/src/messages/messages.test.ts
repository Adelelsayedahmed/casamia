import { describe, expect, it } from "vitest";
import ar from "./ar.json";
import en from "./en.json";

// T051, FR-017, FR-018: both languages have the same entries, none empty, and no brand copy
// mentions Cairo (in either language).
type Tree = { [key: string]: string | Tree };

/** Every entry as [dotted key, text]. */
function entries(tree: Tree, prefix = ""): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === "string" ? [[prefix + key, value]] : entries(value, `${prefix}${key}.`),
  );
}

/** The {placeholders} of a message. */
const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

const english = new Map(entries(en));
const arabic = new Map(entries(ar));

describe("messages", () => {
  it("has the same entries in English and Arabic", () => {
    expect([...arabic.keys()].sort()).toEqual([...english.keys()].sort());
    expect(english.size).toBeGreaterThan(30);
  });

  it.each([...english.keys()])(
    "%s is filled in both languages, with the same placeholders",
    (key) => {
      const en = english.get(key) ?? "";
      const ar = arabic.get(key) ?? "";
      expect(en.trim()).not.toBe("");
      expect(ar.trim()).not.toBe("");
      expect(placeholders(ar)).toEqual(placeholders(en));
    },
  );

  it("writes Arabic in Arabic script", () => {
    const latinOnly = [...arabic].filter(
      ([key, text]) =>
        key !== "language.switchTo" && key !== "language.switchLabel" && !/[؀-ۿ]/.test(text),
    );
    expect(latinOnly).toEqual([]);
  });

  it.each([
    ["en", english],
    ["ar", arabic],
  ] as const)("never mentions Cairo (%s)", (_, messages) => {
    const mentions = [...messages].filter(([, text]) => /cairo|القاهرة/i.test(text));
    expect(mentions).toEqual([]);
  });

  it("the check would catch Cairo in any letter case", () => {
    expect(/cairo|القاهرة/i.test("Showroom in CAIRO")).toBe(true);
    expect(/cairo|القاهرة/i.test("معرضنا في القاهرة")).toBe(true);
  });
});
