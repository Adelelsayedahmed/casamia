// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// T164: every photo the storefront serves is listed in design/PHOTO-SOURCES.md with where it came
// from, so each placeholder can be found and replaced by Casamia's own photoshoot before launch.
// The category photos are the backend's (its own test checks them).
const img = new URL("../../public/img/", import.meta.url);
const list = readFileSync(new URL("../../../../design/PHOTO-SOURCES.md", import.meta.url), "utf8");
const rows = list.split("\n").filter((line) => line.startsWith("| `"));

describe("design/PHOTO-SOURCES.md", () => {
  it("lists every photo in public/img/ once, and none that is not there", () => {
    const listed = rows
      .filter((row) => row.includes(" | storefront `public/img/`: "))
      .map((row) => row.split("`")[1]);
    expect(listed.sort()).toEqual(readdirSync(img).sort());
  });

  it("says what each listed photo is used for and where it came from", () => {
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row).toMatch(/^\| `[^`]+\.(jpe?g|png|webp)` \| \S.* \| \S.* \|$/);
    }
  });
});
