import { describe, expect, it } from "vitest";
import { afterSignIn, oneText, signInAddress, sitePath } from "./paths";

// T111, contracts/routes.md: a `next` that is not a path on this site is dropped (no open
// redirect); signing in goes to it, else to the account.
describe("sitePath", () => {
  it.each(["/en/checkout", "/ar/products/nile-sofa?v=1", "/en/account/orders/order_1"])(
    "keeps %s",
    (path) => {
      expect(sitePath(path)).toBe(path);
    },
  );

  it.each([
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/en/\\evil",
    "/en/a b",
    "en/checkout",
    "",
    `/${"a".repeat(2_000)}`,
    null,
    undefined,
  ])("drops %j", (path) => {
    expect(sitePath(path)).toBeNull();
  });
});

describe("where signing in leads", () => {
  it("goes to `next` on this site, else to the account", () => {
    expect(afterSignIn("/ar/checkout", "ar")).toBe("/ar/checkout");
    expect(afterSignIn("https://evil.example", "ar")).toBe("/ar/account");
    expect(afterSignIn(undefined, "en")).toBe("/en/account");
  });

  it("builds the sign-in page's address with `next` and the piece to save", () => {
    expect(signInAddress("en", "/en/products/nile-sofa", "prod_sofa")).toBe(
      "/en/account/sign-in?next=%2Fen%2Fproducts%2Fnile-sofa&save=prod_sofa",
    );
    expect(signInAddress("ar", "//evil.example")).toBe("/ar/account/sign-in");
    expect(signInAddress("ar", null, "prod_1")).toBe("/ar/account/sign-in?save=prod_1");
  });
});

describe("oneText", () => {
  it("takes one text of a reasonable length", () => {
    expect(oneText("k3y")).toBe("k3y");
    expect(oneText("x".repeat(101), 100)).toBeUndefined();
    expect(oneText(["a", "b"])).toBeUndefined();
    expect(oneText("")).toBeUndefined();
    expect(oneText(undefined)).toBeUndefined();
  });
});
