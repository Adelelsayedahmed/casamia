import { describe, expect, it } from "@jest/globals";
import { keyHash, keyMatches, pageKeyFor } from "../order-key";
import { requestKeyFor } from "../request-key";

// T063 (feature 004), data-model.md D31 `payment_request.key_hash`: the pay page's private key, made
// as the order page's is (order-key.unit.spec.ts tests the hash and the comparing).
const SECRET = "test-only-cookie-secret";

describe("requestKeyFor", () => {
  const key = requestKeyFor("preq_01", SECRET);

  it("is 32 bytes in base64url, the same each time for one request", () => {
    expect(key).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(requestKeyFor("preq_01", SECRET)).toBe(key);
  });

  it("differs for another request, with another secret, and from an order page's key", () => {
    expect(requestKeyFor("preq_02", SECRET)).not.toBe(key);
    expect(requestKeyFor("preq_01", "another-secret")).not.toBe(key);
    expect(pageKeyFor("preq_01", SECRET)).not.toBe(key);
  });

  it("matches its own hash only", () => {
    expect(keyMatches(key, keyHash(key))).toBe(true);
    expect(keyMatches(requestKeyFor("preq_02", SECRET), keyHash(key))).toBe(false);
  });

  it("refuses an empty secret", () => {
    expect(() => requestKeyFor("preq_01", "")).toThrow("The payment request's key needs a secret");
  });
});
