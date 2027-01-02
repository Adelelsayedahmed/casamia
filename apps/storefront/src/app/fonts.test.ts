import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fontCalls } from "../test/next-font-local.ts";
import { fontVariables } from "./fonts.ts";

// research R7: the three families of the design, the weights it uses, shown at once (swap), from
// files kept in the repository (fonts/README.md). The Arabic family and the italics are not
// preloaded, so they do not slow a page's photo (SC-003; feature 006, SC-009).
const latin =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD";
const range = (index: number) =>
  fontCalls[index]?.declarations.find((d) => d.prop === "unicode-range")?.value;

describe("fonts", () => {
  it("loads Cormorant Garamond 300/400/500 with italics, Hanken Grotesk 300/400/500 and IBM Plex Sans Arabic 300/400", () => {
    // The letter ranges are checked on their own below (toEqual skips a field set to undefined).
    expect(fontCalls.map((call) => ({ ...call, declarations: undefined }))).toEqual([
      {
        src: [
          { path: "./fonts/cormorant-garamond-latin.woff2", weight: "300", style: "normal" },
          { path: "./fonts/cormorant-garamond-latin.woff2", weight: "400", style: "normal" },
          { path: "./fonts/cormorant-garamond-latin.woff2", weight: "500", style: "normal" },
        ],
        display: "swap",
        adjustFontFallback: false,
        fallback: ["Cormorant Garamond Fallback"],
        variable: "--font-cormorant",
      },
      {
        src: [
          { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "300", style: "italic" },
          { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "400", style: "italic" },
          { path: "./fonts/cormorant-garamond-italic-latin.woff2", weight: "500", style: "italic" },
        ],
        display: "swap",
        preload: false,
        adjustFontFallback: false,
        fallback: ["Cormorant Garamond Fallback"],
        variable: "--font-cormorant-italic",
      },
      {
        src: [
          { path: "./fonts/hanken-grotesk-latin.woff2", weight: "300" },
          { path: "./fonts/hanken-grotesk-latin.woff2", weight: "400" },
          { path: "./fonts/hanken-grotesk-latin.woff2", weight: "500" },
        ],
        style: "normal",
        display: "swap",
        adjustFontFallback: false,
        fallback: ["Hanken Grotesk Fallback"],
        variable: "--font-hanken",
      },
      {
        src: [
          { path: "./fonts/ibm-plex-sans-arabic-300-arabic.woff2", weight: "300" },
          { path: "./fonts/ibm-plex-sans-arabic-400-arabic.woff2", weight: "400" },
        ],
        style: "normal",
        display: "swap",
        preload: false,
        adjustFontFallback: false,
        fallback: ["IBM Plex Sans Arabic Fallback"],
        variable: "--font-plex-arabic",
      },
    ]);
  });

  it("keeps Google's letter ranges, and the space for the Arabic family", () => {
    expect(fontCalls.map((call) => call.declarations.map((d) => d.prop))).toEqual([
      ["unicode-range"],
      ["unicode-range"],
      ["unicode-range"],
      ["unicode-range"],
    ]);
    for (const family of [0, 1, 2]) expect(range(family)).toBe(latin);
    expect(range(3)).toMatch(/^U\+0020, U\+0600-06FF, U\+0750-077F, .+, U\+1EEF0-1EEF1$/);
  });

  it("finds every file it names in the repository, beside each family's licence", () => {
    const folder = join(import.meta.dirname, "fonts");
    const files = new Set(fontCalls.flatMap((call) => call.src.map((file) => file.path)));
    expect(files.size).toBe(5);
    for (const file of files) expect(existsSync(join(import.meta.dirname, file))).toBe(true);
    for (const family of ["cormorantgaramond", "hankengrotesk", "ibmplexsansarabic"]) {
      expect(readFileSync(join(folder, `OFL-${family}.txt`), "utf8")).toContain(
        "SIL Open Font License, Version 1.1",
      );
    }
  });

  it("declares each family's stand-in in globals.css", () => {
    const css = readFileSync(join(import.meta.dirname, "globals.css"), "utf8");
    for (const name of fontCalls.flatMap((call) => call.fallback)) {
      expect(css).toContain(`font-family: "${name}";`);
    }
  });

  it("gives the page every font variable", () => {
    expect(fontVariables.split(" ")).toEqual([
      "var---font-cormorant",
      "var---font-cormorant-italic",
      "var---font-hanken",
      "var---font-plex-arabic",
    ]);
  });
});
