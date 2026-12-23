import { describe, expect, it } from "@jest/globals";
import { keyHash } from "../order-key";
import {
  emailId,
  linkMetadata,
  linkUrl,
  linkWorks,
  newLinkKey,
  pathOnSite,
  productIdOf,
} from "../sign-in-links";

// Sign-in links (research R10, FR-033, FR-036, data-model.md D25): a random key whose hash the
// identity keeps for 30 minutes; the page to go to after signing in only on this site; the piece a
// guest asked to save.
const NOW = Date.parse("2027-01-04T10:00:00Z");

describe("sign-in links", () => {
  it("makes a new random key each time, of 43 characters", () => {
    const keys = new Set(Array.from({ length: 20 }, newLinkKey));
    expect(keys.size).toBe(20);
    for (const key of keys) expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("keeps the key's hash and an expiry 30 minutes on", () => {
    expect(linkMetadata("abc", NOW)).toEqual({
      key_hash: keyHash("abc"),
      expires_at: "2027-01-04T10:30:00.000Z",
    });
  });

  it("works with its key until it expires", () => {
    const kept = linkMetadata("abc", NOW);
    expect(linkWorks(kept, "abc", NOW + 29 * 60_000)).toBe(true);
    expect(linkWorks(kept, "abc", NOW + 30 * 60_000)).toBe(false);
    expect(linkWorks(kept, "abd", NOW)).toBe(false);
    expect(linkWorks({ key_hash: keyHash("abc") }, "abc", NOW)).toBe(false);
    expect(linkWorks({ key_hash: keyHash("abc"), expires_at: "soon" }, "abc", NOW)).toBe(false);
    expect(linkWorks({}, "abc", NOW)).toBe(false);
    expect(linkWorks(null, "abc", NOW)).toBe(false);
  });

  it("writes an email as the identity's id: trimmed, in lower case", () => {
    expect(emailId("  Mona@Example.COM ")).toBe("mona@example.com");
  });

  it("keeps a page to go to only when it is on this site", () => {
    for (const path of ["/en/account", "/ar/products/nile-sofa?x=1", "/"]) {
      expect(pathOnSite(path)).toBe(path);
    }
    for (const path of [
      "https://evil.example",
      "//evil.example",
      "/\\evil.example",
      "en/account",
      "/en/a b",
      `/${"a".repeat(500)}`,
      42,
      undefined,
    ]) {
      expect(pathOnSite(path)).toBeNull();
    }
  });

  it("keeps a piece to save only when it is a product's id", () => {
    expect(productIdOf("prod_01JABCDEF")).toBe("prod_01JABCDEF");
    for (const save of ["variant_01", "prod_", "prod_1;drop", 7, null]) {
      expect(productIdOf(save)).toBeNull();
    }
  });

  it("links to the site's sign-in link page in the asked language", () => {
    const base = { email: "mona+home@example.com", key: "k1", next: null, save: null };
    expect(linkUrl("https://casamia.example", { ...base, locale: "ar" })).toBe(
      "https://casamia.example/ar/account/sign-in/link?email=mona%2Bhome%40example.com&key=k1",
    );
    expect(
      linkUrl("https://casamia.example", {
        ...base,
        locale: "en",
        next: "/en/products/nile-sofa",
        save: "prod_1",
      }),
    ).toBe(
      "https://casamia.example/en/account/sign-in/link?email=mona%2Bhome%40example.com&key=k1&next=%2Fen%2Fproducts%2Fnile-sofa&save=prod_1",
    );
  });
});
