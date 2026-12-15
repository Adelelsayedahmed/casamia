import { describe, expect, it } from "vitest";
import { readEnv, siteIndexable } from "./env.ts";

// contracts/environment.md, storefront: SITE_URL (required), SITE_INDEXABLE (default false), and
// from phase 5 the backend's address and publishable key (required) and the catalogue's cache time.
const backend = {
  MEDUSA_BACKEND_URL: "http://localhost:9000",
  MEDUSA_PUBLISHABLE_KEY: "pk_test",
};
const site = { SITE_URL: "http://localhost:3000", ...backend };

describe("readEnv", () => {
  it("parses valid settings", () => {
    expect(
      readEnv({
        SITE_URL: "https://casamia.example",
        SITE_INDEXABLE: "true",
        MEDUSA_BACKEND_URL: "https://api.casamia.example",
        MEDUSA_PUBLISHABLE_KEY: "pk_live",
        CATALOG_CACHE_SECONDS: "60",
      }),
    ).toEqual({
      siteUrl: "https://casamia.example",
      siteIndexable: true,
      medusaBackendUrl: "https://api.casamia.example",
      medusaPublishableKey: "pk_live",
      catalogCacheSeconds: 60,
    });
  });

  it("drops a trailing slash from SITE_URL and MEDUSA_BACKEND_URL", () => {
    const env = readEnv({ ...site, SITE_URL: "http://localhost:3000/" });
    expect(env.siteUrl).toBe("http://localhost:3000");
    expect(
      readEnv({ ...site, MEDUSA_BACKEND_URL: "http://localhost:9000//" }).medusaBackendUrl,
    ).toBe("http://localhost:9000");
  });

  it("keeps the site out of search engines unless SITE_INDEXABLE is true", () => {
    for (const value of [undefined, "", "false"]) {
      expect(readEnv({ ...site, SITE_INDEXABLE: value }).siteIndexable).toBe(false);
    }
  });

  it("names a missing or invalid SITE_URL", () => {
    expect(() => readEnv(backend)).toThrow("SITE_URL");
    expect(() => readEnv({ ...site, SITE_URL: " " })).toThrow("SITE_URL");
    expect(() => readEnv({ ...site, SITE_URL: "casamia.example" })).toThrow("SITE_URL");
    expect(() => readEnv({ ...site, SITE_URL: "ftp://casamia.example" })).toThrow("SITE_URL");
  });

  it("names an invalid SITE_INDEXABLE instead of guessing", () => {
    expect(() => readEnv({ ...site, SITE_INDEXABLE: "yes" })).toThrow("SITE_INDEXABLE");
  });

  it("names a missing or invalid MEDUSA_BACKEND_URL", () => {
    expect(() => readEnv({ ...site, MEDUSA_BACKEND_URL: undefined })).toThrow("MEDUSA_BACKEND_URL");
    expect(() => readEnv({ ...site, MEDUSA_BACKEND_URL: "localhost:9000" })).toThrow(
      "MEDUSA_BACKEND_URL",
    );
  });

  it("names a missing MEDUSA_PUBLISHABLE_KEY", () => {
    expect(() => readEnv({ ...site, MEDUSA_PUBLISHABLE_KEY: undefined })).toThrow(
      "MEDUSA_PUBLISHABLE_KEY",
    );
    expect(() => readEnv({ ...site, MEDUSA_PUBLISHABLE_KEY: " " })).toThrow(
      "MEDUSA_PUBLISHABLE_KEY",
    );
  });

  it("keeps a copy of the categories for 5 minutes unless CATALOG_CACHE_SECONDS says otherwise", () => {
    expect(readEnv(site).catalogCacheSeconds).toBe(300);
    expect(readEnv({ ...site, CATALOG_CACHE_SECONDS: "" }).catalogCacheSeconds).toBe(300);
    expect(readEnv({ ...site, CATALOG_CACHE_SECONDS: "2" }).catalogCacheSeconds).toBe(2);
    expect(() => readEnv({ ...site, CATALOG_CACHE_SECONDS: "5m" })).toThrow(
      "CATALOG_CACHE_SECONDS",
    );
  });
});

describe("siteIndexable", () => {
  it("is true only for SITE_INDEXABLE=true, needing no other setting", () => {
    expect(siteIndexable({ SITE_INDEXABLE: "true" })).toBe(true);
    for (const value of ["false", "", undefined, "yes", "TRUE"]) {
      expect(siteIndexable({ SITE_INDEXABLE: value })).toBe(false);
    }
  });
});
