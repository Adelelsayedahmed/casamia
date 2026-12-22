import { createHash } from "node:crypto";
import { describe, expect, it } from "@jest/globals";
import { keyHash, keyMatches, pageKeyFor } from "../order-key";

// T039, data-model.md D21, research R8: the order page's private key. 32 bytes no one can guess
// without the server's secret, written in base64url; only its SHA-256 is kept on the order.
const SECRET = "test-only-cookie-secret";

describe("pageKeyFor", () => {
  it("is 32 bytes in base64url: 43 letters, digits, - and _", () => {
    const key = pageKeyFor("order_01", SECRET);
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(Buffer.from(key, "base64url")).toHaveLength(32);
  });

  it("is the same for one order, so an email sent again links to the same page", () => {
    expect(pageKeyFor("order_01", SECRET)).toBe(pageKeyFor("order_01", SECRET));
  });

  it("differs for another order, and with another secret", () => {
    const key = pageKeyFor("order_01", SECRET);
    expect(pageKeyFor("order_02", SECRET)).not.toBe(key);
    expect(pageKeyFor("order_01", "another-secret")).not.toBe(key);
  });

  it("refuses an empty secret", () => {
    expect(() => pageKeyFor("order_01", "")).toThrow("The order page key needs a secret");
  });
});

describe("keyHash", () => {
  it("is the key's SHA-256 in hex", () => {
    const key = pageKeyFor("order_01", SECRET);
    expect(keyHash(key)).toBe(createHash("sha256").update(key).digest("hex"));
    expect(keyHash(key)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("keyMatches", () => {
  const key = pageKeyFor("order_01", SECRET);
  const hash = keyHash(key);

  it("accepts the key whose hash is kept", () => {
    expect(keyMatches(key, hash)).toBe(true);
  });

  it("refuses a key with one character changed, another key, or none", () => {
    const changed = `${key.slice(0, -1)}${key.endsWith("A") ? "B" : "A"}`;
    expect(keyMatches(changed, hash)).toBe(false);
    expect(keyMatches(pageKeyFor("order_02", SECRET), hash)).toBe(false);
    expect(keyMatches("", hash)).toBe(false);
  });

  it("refuses any key when no hash, or a hash of the wrong shape, is kept", () => {
    expect(keyMatches(key, undefined)).toBe(false);
    expect(keyMatches(key, null)).toBe(false);
    expect(keyMatches(key, 42)).toBe(false);
    expect(keyMatches(key, "abc")).toBe(false);
    expect(keyMatches(key, "z".repeat(64))).toBe(false);
  });
});
