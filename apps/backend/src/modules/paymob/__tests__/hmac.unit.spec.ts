import { createHmac } from "node:crypto";
import { describe, expect, it } from "@jest/globals";
import { HMAC_FIELDS, noticeText, signNotice, verifyNotice } from "../hmac";
import fixture from "./fixtures/stand-in-notice.json";

// T008: Paymob's notice signature (contracts/paymob.md "The notice coming in", step 1, research
// R3). HMAC-SHA512 over 20 fields of `obj`, in order, joined with nothing between, booleans as
// true/false, lower-case hex, compared in constant time. Money code: 100% coverage.

const obj = {
  amount_cents: 6950000,
  created_at: "2026-12-24T14:02:11.123456",
  currency: "EGP",
  error_occured: false,
  has_parent_transaction: false,
  id: 192036465,
  integration_id: 1001,
  is_3d_secure: true,
  is_auth: false,
  is_capture: false,
  is_refunded: false,
  is_standalone_payment: true,
  is_voided: false,
  order: { id: 217503754, merchant_order_id: "payses_01" },
  owner: 302852,
  pending: false,
  source_data: { pan: "4242", sub_type: "Visa", type: "card" },
  success: true,
};

const TEXT =
  "69500002026-12-24T14:02:11.123456EGPfalsefalse1920364651001truefalsefalsefalsetruefalse217503754302852false4242Visacardtrue";

describe("the signed text", () => {
  it("joins the 20 fields in Paymob's order, nested ones included, booleans as true/false", () => {
    expect(HMAC_FIELDS).toHaveLength(20);
    expect(noticeText(obj)).toBe(TEXT);
  });

  it("writes a null value as null, as the notice carries it", () => {
    expect(noticeText({ ...obj, source_data: { ...obj.source_data, sub_type: null } })).toBe(
      TEXT.replace("Visacard", "nullcard"),
    );
  });

  it("has no text for a notice missing a field or that is not an object", () => {
    const noOwner: Partial<typeof obj> = { ...obj };
    delete noOwner.owner;
    expect(noticeText(noOwner)).toBeNull();
    expect(noticeText({ ...obj, order: null })).toBeNull();
    expect(noticeText({ ...obj, source_data: "card" })).toBeNull();
    expect(noticeText({ ...obj, currency: { code: "EGP" } })).toBeNull();
    expect(noticeText(null)).toBeNull();
    expect(noticeText([obj])).toBeNull();
  });
});

describe("signNotice and verifyNotice", () => {
  const secret = "test-secret";
  const expected = createHmac("sha512", secret).update(TEXT).digest("hex");

  it("signs as Paymob does, in lower-case hex", () => {
    expect(signNotice(obj, secret)).toBe(expected);
    expect(signNotice({}, secret)).toBeNull();
  });

  it("accepts the right HMAC", () => {
    expect(verifyNotice(obj, expected, secret)).toBe(true);
  });

  it("refuses a wrong, changed, missing or empty HMAC, or an upper-case one", () => {
    expect(
      verifyNotice(obj, expected.replace(/^./, expected.startsWith("a") ? "b" : "a"), secret),
    ).toBe(false);
    expect(verifyNotice({ ...obj, amount_cents: 6950100 }, expected, secret)).toBe(false);
    expect(verifyNotice(obj, undefined, secret)).toBe(false);
    expect(verifyNotice(obj, "", secret)).toBe(false);
    expect(verifyNotice(obj, ["a", "b"], secret)).toBe(false);
    expect(verifyNotice(obj, expected.toUpperCase(), secret)).toBe(false);
    expect(verifyNotice(obj, expected.slice(0, 64), secret)).toBe(false);
  });

  it("refuses everything when there is no secret, and a notice it can't read", () => {
    expect(verifyNotice(obj, createHmac("sha512", "").update(TEXT).digest("hex"), "")).toBe(false);
    expect(verifyNotice({ id: 1 }, expected, secret)).toBe(false);
  });

  it("accepts a notice the Paymob stand-in signed", () => {
    expect(verifyNotice(fixture.notice.obj, fixture.hmac, fixture.secret)).toBe(true);
    expect(verifyNotice(fixture.notice.obj, fixture.hmac, "another-secret")).toBe(false);
  });
});
