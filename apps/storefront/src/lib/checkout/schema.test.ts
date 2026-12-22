import { describe, expect, it } from "vitest";
import { testFees, testOrder } from "@/test/order";
import { feesSchema, orderViewSchema, placedSchema } from "./schema";

// T046, contracts/store-api.md: the fees, a placed order and an order's page are checked before
// the storefront uses them.
describe("checkout's answers", () => {
  it("takes the 27's fees: an amount, 0, or none", () => {
    expect(feesSchema.parse({ fees: testFees() }).fees).toEqual(testFees());
    expect(feesSchema.safeParse({ fees: [{ ...testFees()[0], fee: -1 }] }).success).toBe(false);
    expect(feesSchema.safeParse({ fees: [{ ...testFees()[0], fee: 1.5 }] }).success).toBe(false);
    expect(feesSchema.safeParse({}).success).toBe(false);
  });

  it("takes a placed order's id, number and key", () => {
    expect(placedSchema.safeParse({ orderId: "order_1", number: 1042, pageKey: "k" }).success).toBe(
      true,
    );
    expect(placedSchema.safeParse({ orderId: "", number: 1042, pageKey: "k" }).success).toBe(false);
  });

  it("takes an order as its page shows it, and refuses one with a part missing or wrong", () => {
    expect(orderViewSchema.parse(testOrder())).toEqual(testOrder());
    expect(orderViewSchema.safeParse({ ...testOrder(), contact: undefined }).success).toBe(false);
    expect(orderViewSchema.safeParse({ ...testOrder(), total: "69500" }).success).toBe(false);
    expect(
      orderViewSchema.safeParse({
        ...testOrder(),
        payment: { method: "card", paid: true, toPay: 0 },
      }).success,
    ).toBe(false);
  });

  it("takes an order's status, when it changed, and its latest request to cancel", () => {
    const delivered = testOrder({
      status: "delivered",
      statusAt: "2027-02-01T22:30:00.000Z",
      cancelRequest: { status: "declined", at: "2026-12-24T10:00:00.000Z" },
    });
    expect(orderViewSchema.parse(delivered)).toEqual(delivered);
    for (const wrong of [
      { status: "shipped" },
      { statusAt: undefined },
      { cancelRequest: { status: "maybe", at: "2026-12-24T10:00:00.000Z" } },
      { cancelRequest: { status: "waiting" } },
    ]) {
      expect(orderViewSchema.safeParse({ ...testOrder(), ...wrong }).success).toBe(false);
    }
  });
});
