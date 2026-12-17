// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendEnv } from "@/test/categories";
import { frameMetadata } from "../components/layout/frame";
import proxy from "../proxy";
import robots from "./robots";

// T190, FR-054, research R16, contracts/routes.md: staging (SITE_INDEXABLE=false, or unset) tells
// search engines to stay away three ways: robots.txt, the robots meta tag and the X-Robots-Tag
// header. All three are read for each visit, so one image serves staging and the live shop.
// "Wait for the visit" needs a real request, which a unit test has none of.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  connection: () => Promise.resolve(),
}));

beforeEach(() => {
  vi.stubEnv("SITE_URL", "https://staging.casamia.example");
  for (const [name, value] of Object.entries(backendEnv)) vi.stubEnv(name, value);
});
afterEach(() => {
  vi.unstubAllEnvs();
});

const visit = (path: string) => proxy(new NextRequest(new URL(path, "https://shop.example")));

describe("staging: SITE_INDEXABLE false or unset", () => {
  it.each([["false"], [""], [undefined]])("robots.txt disallows everything (%s)", async (value) => {
    vi.stubEnv("SITE_INDEXABLE", value);
    expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
  });

  it.each(["/en", "/ar/coming-soon", "/", "/fr/x"])(
    "every page answers with X-Robots-Tag: noindex, nofollow (%s)",
    (path) => {
      vi.stubEnv("SITE_INDEXABLE", "false");
      expect(visit(path).headers.get("x-robots-tag")).toBe("noindex, nofollow");
    },
  );

  it("every page carries the robots meta tag noindex, nofollow", async () => {
    vi.stubEnv("SITE_INDEXABLE", "false");
    expect((await frameMetadata("en")).robots).toEqual({ index: false, follow: false });
  });

  it("an invalid value keeps the site out of search engines too", async () => {
    vi.stubEnv("SITE_INDEXABLE", "yes");
    expect(await robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(visit("/en").headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});

describe("the live shop: SITE_INDEXABLE true", () => {
  beforeEach(() => {
    vi.stubEnv("SITE_INDEXABLE", "true");
  });

  it("robots.txt allows everything and names the sitemaps (FR-049)", async () => {
    expect(await robots()).toEqual({
      rules: { userAgent: "*", allow: "/" },
      sitemap: "https://staging.casamia.example/sitemap.xml",
    });
  });

  it.each(["/en", "/"])("no X-Robots-Tag header (%s)", (path) => {
    expect(visit(path).headers.has("x-robots-tag")).toBe(false);
  });

  it("no robots meta tag", async () => {
    expect((await frameMetadata("en")).robots).toBeUndefined();
  });
});
