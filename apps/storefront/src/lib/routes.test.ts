import { describe, expect, it } from "vitest";
import { localHref, paths } from "./routes.ts";

// FR-026, contracts/routes.md: built pages link to themselves; every other page links to the
// branded "coming soon" page, so no link is dead.
describe("localHref", () => {
  it.each(["en", "ar"] as const)("links built pages to themselves in %s", (locale) => {
    expect(localHref(paths.home, locale)).toBe(`/${locale}`);
    expect(localHref(paths.comingSoon, locale)).toBe(`/${locale}/coming-soon`);
  });

  it("keeps a section anchor on a built page", () => {
    expect(localHref("/#showroom", "ar")).toBe("/ar#showroom");
    expect(localHref("/coming-soon#top", "en")).toBe("/en/coming-soon#top");
  });

  it.each([
    paths.category("living"),
    paths.search,
    paths.account,
    paths.bag,
    paths.privacy,
    paths.terms,
    "/showroom",
    "/made-to-measure",
    "/sale",
    "/help/delivery",
    "/showroom#hours",
  ])("sends %s, not built yet, to the coming-soon page", (path) => {
    expect(localHref(path, "en")).toBe("/en/coming-soon");
    expect(localHref(path, "ar")).toBe("/ar/coming-soon");
  });

  it("leaves links to other sites unchanged", () => {
    expect(localHref("https://wa.me/201000000000", "ar")).toBe("https://wa.me/201000000000");
  });

  it.each(["showroom", "http://casamia.example", "javascript:alert(1)", "//evil.example", ""])(
    "refuses %j, which is neither a site path nor an https address",
    (href) => {
      expect(() => localHref(href, "en")).toThrow(href === "" ? "Not a link" : href);
    },
  );

  it("builds category paths from handles", () => {
    expect(paths.category("living")).toBe("/c/living");
  });
});
