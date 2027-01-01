// @vitest-environment node
import { describe, expect, it } from "vitest";
import { paths } from "@/lib/routes";
import { cameFrom, isQuiet, pageAddress, searchable } from "./address";

// Feature 006 T029, FR-019, contracts/measuring.md: which pages are silent, and what may be told of
// an address anywhere else.
const SITE = "https://casamia.example";

describe("a page for one customer", () => {
  it("is silent: the account, an order, a payment, signing in, unsubscribing", () => {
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
    ]) {
      expect(isQuiet(`/en${path}`), path).toBe(true);
      expect(isQuiet(`/ar${path}`), path).toBe(true);
    }
  });

  it("is no other: the shop, the bag, checkout and the page back from Paymob", () => {
    for (const path of ["", paths.shop, paths.bag, paths.checkout, paths.paying, paths.returns]) {
      expect(isQuiet(`/en${path}`), path).toBe(false);
    }
    // A word that only starts like one of them.
    expect(isQuiet("/en/accounts")).toBe(false);
    expect(isQuiet("/en/shop/orders")).toBe(false);
  });
});

describe("what is told of a page's address", () => {
  it("is its path and a campaign's words, and nothing else of its query", () => {
    expect(pageAddress(`${SITE}/en/shop`)).toBe(`${SITE}/en/shop`);
    expect(pageAddress(`${SITE}/en/search?q=mona%40example.com#x`)).toBe(`${SITE}/en/search`);
    expect(
      pageAddress(
        `${SITE}/ar/sale?utm_source=ig&utm_campaign=winter%20sale&fbclid=a-B_1&gclid=2&gbraid=3&wbraid=4&email=x&utm=5`,
      ),
    ).toBe(
      `${SITE}/ar/sale?utm_source=ig&utm_campaign=winter+sale&fbclid=a-B_1&gclid=2&gbraid=3&wbraid=4`,
    );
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

  it("are not when they look like an email or a telephone number, in any digits", () => {
    for (const words of ["mona@example.com", "010 1234 5678", "+20-10-1234", "٠١٠١٢٣٤٥٦٧٨"]) {
      expect(searchable(words), words).toBeNull();
    }
  });
});
