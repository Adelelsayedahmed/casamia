// @vitest-environment node
import { pagePaths } from "@casamia/site-content";
import { describe, expect, it } from "vitest";
import { paths } from "@/lib/routes";
import { cameFrom, isPublic, pageAddress, QUIET_PAGES, searchable } from "./address";

// Feature 006 T029, FR-019, contracts/measuring.md: which pages are silent, and what may be told of
// an address anywhere else.
const SITE = "https://casamia.example";

describe("the pages that may be told of", () => {
  it("are the public ones, in both languages", () => {
    const handles = [
      paths.category("living"),
      paths.collection("new-in"),
      paths.product("nile-sofa"),
    ];
    const nine = Object.values(pagePaths);
    for (const path of [
      "",
      "/",
      paths.shop,
      paths.sale,
      paths.looks,
      paths.search,
      paths.bag,
      paths.checkout,
      paths.paying,
      paths.comingSoon,
      ...handles,
      ...nine,
    ]) {
      expect(isPublic(`/en${path}`), path).toBe(true);
      expect(isPublic(`/ar${path}`), path).toBe(true);
    }
  });

  it("are never one customer's: the account, an order, a payment, signing in, unsubscribing", () => {
    for (const path of [
      paths.account,
      paths.signIn,
      paths.signInLink,
      paths.addresses,
      paths.wishlist,
      paths.accountOrder("order_1"),
      paths.accountReturn("order_1"),
      paths.order("order_1", "k3y"),
      paths.orderReturn("order_1", "k3y"),
      paths.pay("preq_1", "k3y"),
      `${paths.pay("preq_1", "k3y")}/done`,
      paths.unsubscribe,
      ...QUIET_PAGES.map((name) => `/${name}`),
    ]) {
      expect(isPublic(`/en${path}`), path).toBe(false);
      expect(isPublic(`/ar${path}`), path).toBe(false);
    }
  });

  it("are not an order's address in another spelling, nor a page not found", () => {
    for (const path of [
      // Opens the order all the same.
      "/en/%6Frders/order_1/k3y",
      "/fr/orders/order_1/k3y",
      "/En/orders/order_1/k3y",
      "/en/Orders/order_1/k3y",
      "/en//orders/order_1/k3y",
      "/en/shop/orders/order_1/k3y",
      "/en/products/mona@example.com",
      "/en/products/mona%40example.com",
      "/en/products/01012345678",
      "/en/anything",
      "/unknown.txt",
      "/",
    ]) {
      expect(isPublic(path), path).toBe(false);
    }
  });
});

describe("what is told of a page's address", () => {
  it("is its path and what brought the visitor, and nothing else of its query", () => {
    expect(pageAddress(`${SITE}/en/shop`)).toBe(`${SITE}/en/shop`);
    expect(pageAddress(`${SITE}/en/search?q=mona%40example.com#x`)).toBe(`${SITE}/en/search`);
    const ours = "utm_source=ig&utm_campaign=winter+sale&fbclid=a-B_1.2&gclid=2&gbraid=3&wbraid=4";
    expect(pageAddress(`${SITE}/ar/sale?${ours}&email=x&utm=5`)).toBe(`${SITE}/ar/sale?${ours}`);
  });

  it("holds nothing a stranger wrote in a campaign's name or words", () => {
    for (const query of [
      "utm_email=mona",
      "utm_source=mona%40example.com",
      "utm_content=01012345678",
      "utm_term=%2Forders%2Forder_1%2Fk3y",
      "fbclid=a%3B%20Domain%3Dx",
    ]) {
      expect(pageAddress(`${SITE}/en?${query}`), query).toBe(`${SITE}/en`);
    }
  });

  it("of the one before is another site without its path, or a public page of the shop", () => {
    expect(cameFrom("https://www.instagram.com/p/abc?x=1", SITE)).toBe(
      "https://www.instagram.com/",
    );
    expect(cameFrom("android-app://com.google.android.gm/mail/1", SITE)).toBe(
      "android-app://com.google.android.gm/",
    );
    expect(cameFrom(`${SITE}/en/shop?q=1&utm_source=ig`, SITE)).toBe(
      `${SITE}/en/shop?utm_source=ig`,
    );
  });

  it("is nothing for an order's page, and for nowhere", () => {
    expect(cameFrom(`${SITE}/en/orders/order_1/k3y`, SITE)).toBe("");
    expect(cameFrom(`${SITE}/en/%6Frders/order_1/k3y`, SITE)).toBe("");
    expect(cameFrom("", SITE)).toBe("");
    expect(cameFrom("not an address", SITE)).toBe("");
  });
});

describe("the words searched for", () => {
  it("are told as they are", () => {
    for (const words of ["linen sofa", "كنبة كتان", "sofa 240", "160 x 200"]) {
      expect(searchable(words)).toBe(words);
    }
  });

  it("are not when they look like an email, a telephone number in any digits, or an address", () => {
    for (const words of [
      "mona@example.com",
      "010 1234 5678",
      "+20-10-1234",
      "٠١٠١٢٣٤٥٦٧٨",
      "https://casamia.example/en/orders/order_1/k3y",
    ]) {
      expect(searchable(words), words).toBeNull();
    }
  });
});
