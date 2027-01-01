import { pagePaths } from "@casamia/site-content";
import { describe, expect, it } from "vitest";
import { localHref, paths } from "./routes.ts";

// FR-026, contracts/routes.md: built pages link to themselves; every other page links to the
// branded "coming soon" page, so no link is dead. Feature 002 builds the shop, category,
// collection, sale, product, search and looks pages; `/c/` is retired (FR-040). Feature 003 builds
// the bag in its phase 1, the checkout in phase 2, the account in phase 5. Feature 004 builds the
// page Paymob sends the shopper back to, and the page of a payment the team asked for. Feature 005
// builds "Ask to return". Feature 006 builds the help pages, Privacy and Terms (FR-007).
describe("localHref", () => {
  it.each(["en", "ar"] as const)("links built pages to themselves in %s", (locale) => {
    expect(localHref(paths.home, locale)).toBe(`/${locale}`);
    expect(localHref(paths.comingSoon, locale)).toBe(`/${locale}/coming-soon`);
    expect(localHref(paths.shop, locale)).toBe(`/${locale}/shop`);
    expect(localHref(paths.sale, locale)).toBe(`/${locale}/sale`);
    expect(localHref(paths.search, locale)).toBe(`/${locale}/search`);
    expect(localHref(paths.looks, locale)).toBe(`/${locale}/looks`);
    expect(localHref(paths.bag, locale)).toBe(`/${locale}/bag`);
    expect(localHref(paths.checkout, locale)).toBe(`/${locale}/checkout`);
    expect(localHref(paths.paying, locale)).toBe(`/${locale}/checkout/paying`);
    expect(localHref(paths.category("living"), locale)).toBe(`/${locale}/shop/living`);
    expect(localHref(paths.collection("picked-for-you"), locale)).toBe(
      `/${locale}/collections/picked-for-you`,
    );
    expect(localHref(paths.product("nile-sofa"), locale)).toBe(`/${locale}/products/nile-sofa`);
    expect(localHref(paths.account, locale)).toBe(`/${locale}/account`);
    expect(localHref(paths.signIn, locale)).toBe(`/${locale}/account/sign-in`);
    expect(localHref(paths.signInLink, locale)).toBe(`/${locale}/account/sign-in/link`);
    expect(localHref(paths.addresses, locale)).toBe(`/${locale}/account/addresses`);
    expect(localHref(paths.wishlist, locale)).toBe(`/${locale}/account/wishlist`);
    expect(localHref(paths.unsubscribe, locale)).toBe(`/${locale}/newsletter/unsubscribe`);
    expect(localHref(paths.accountOrder("order_01"), locale)).toBe(
      `/${locale}/account/orders/order_01`,
    );
    expect(localHref(paths.order("order_01", "k3y"), locale)).toBe(
      `/${locale}/orders/order_01/k3y`,
    );
    expect(localHref(paths.orderReturn("order_01", "k3y"), locale)).toBe(
      `/${locale}/orders/order_01/k3y/return`,
    );
    expect(localHref(paths.accountReturn("order_01"), locale)).toBe(
      `/${locale}/account/orders/order_01/return`,
    );
    expect(localHref(paths.pay("preq_01", "k3y"), locale)).toBe(`/${locale}/pay/preq_01/k3y`);
  });

  it.each(Object.values(pagePaths))("links the page %s to itself", (path) => {
    expect(localHref(path, "ar")).toBe(`/ar${path}`);
    expect([paths.returns, paths.privacy, paths.terms, paths.help(path.slice(6))]).toContain(path);
  });

  it("keeps a built page's query, and its hash after it", () => {
    expect(localHref("/account/sign-in?next=%2Fen%2Fcheckout", "en")).toBe(
      "/en/account/sign-in?next=%2Fen%2Fcheckout",
    );
    expect(localHref("/shop?sort=price#top", "ar")).toBe("/ar/shop?sort=price#top");
    expect(localHref("/showroom?x=1", "en")).toBe("/en/coming-soon");
  });

  it("keeps a section anchor on a built page", () => {
    expect(localHref("/#showroom", "ar")).toBe("/ar#showroom");
    expect(localHref("/coming-soon#top", "en")).toBe("/en/coming-soon#top");
  });

  it.each([
    "/showroom",
    "/made-to-measure",
    "/help",
    "/help/",
    "/help/refunds",
    "/help/returns/x",
    "/privacy/x",
    "/showroom#hours",
    "/shop/living/sofas",
    "/collections/",
    "/products/",
    "/account/orders/",
    "/account/orders/a/b",
    "/orders/order_01",
    "/orders/order_01/k3y/returns",
    "/orders/order_01/k3y/x/return",
    "/account/orders/a/b/return",
    "/pay/preq_01/k3y/return",
    "/pay/preq_01/",
    "/pay/preq_01/k3y/x",
    "/c/living",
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

  it("builds shop paths from handles, never under /c/", () => {
    expect(paths.category("living")).toBe("/shop/living");
    expect(paths.collection("picked-for-you")).toBe("/collections/picked-for-you");
    expect(paths.product("nile-sofa")).toBe("/products/nile-sofa");
  });
});
