import { describe, expect, it } from "vitest";
import { readEnv } from "./env.ts";

// contracts/environment.md, storefront: SITE_URL (required) and SITE_INDEXABLE (default false).
describe("readEnv", () => {
  it("parses valid settings", () => {
    expect(readEnv({ SITE_URL: "https://casamia.example", SITE_INDEXABLE: "true" })).toEqual({
      siteUrl: "https://casamia.example",
      siteIndexable: true,
    });
  });

  it("drops a trailing slash from SITE_URL", () => {
    expect(readEnv({ SITE_URL: "http://localhost:3000/" }).siteUrl).toBe("http://localhost:3000");
  });

  it("keeps the site out of search engines unless SITE_INDEXABLE is true", () => {
    for (const value of [undefined, "", "false"]) {
      expect(
        readEnv({ SITE_URL: "http://localhost:3000", SITE_INDEXABLE: value }).siteIndexable,
      ).toBe(false);
    }
  });

  it("names a missing or invalid SITE_URL", () => {
    expect(() => readEnv({})).toThrow("SITE_URL");
    expect(() => readEnv({ SITE_URL: " " })).toThrow("SITE_URL");
    expect(() => readEnv({ SITE_URL: "casamia.example" })).toThrow("SITE_URL");
    expect(() => readEnv({ SITE_URL: "ftp://casamia.example" })).toThrow("SITE_URL");
  });

  it("names an invalid SITE_INDEXABLE instead of guessing", () => {
    expect(() => readEnv({ SITE_URL: "http://localhost:3000", SITE_INDEXABLE: "yes" })).toThrow(
      "SITE_INDEXABLE",
    );
  });
});
