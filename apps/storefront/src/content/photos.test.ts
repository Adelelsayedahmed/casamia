// @vitest-environment node
import { existsSync } from "node:fs";
import { photoSizes, startValues } from "@casamia/site-content";
import { describe, expect, it } from "vitest";

// T094 of 001, data-model.md "Homepage content": the photos the site starts with are the
// storefront's own, so each must be in public/. Their texts and rules are the package's tests.
const publicDir = new URL("../../public", import.meta.url).pathname;

/** Every photo's address in a part, wherever it is. */
const sources = (value: unknown): string[] => {
  if (typeof value !== "object" || value === null) return [];
  const own = "src" in value && typeof value.src === "string" ? [value.src] : [];
  return [...own, ...Object.values(value).flatMap(sources)];
};

describe("the photos the site starts with", () => {
  it("are all in public/", () => {
    const all = sources(startValues);
    // Four slides, three of the sale, and one each for Made to measure, the designer and the
    // showroom (homepage-design.md).
    expect(all).toHaveLength(4 + 3 + 3);
    for (const src of all) expect(existsSync(publicDir + src), src).toBe(true);
  });

  it("are in every part that shows photos", () => {
    for (const part of Object.keys(photoSizes) as (keyof typeof photoSizes)[]) {
      expect(sources(startValues[part]), part).not.toEqual([]);
    }
  });
});
