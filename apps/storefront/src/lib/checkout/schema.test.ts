import { describe, expect, it } from "vitest";
import { paidOnlineOrder, testFees, testOrder } from "@/test/order";
import {
  feesSchema,
  onlineSchema,
  orderViewSchema,
  paymentStateSchema,
  placedSchema,
} from "./schema";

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
        payment: { ...testOrder().payment, method: "card" },
      }).success,
    ).toBe(false);
  });

  // T095 (feature 004): a refund says where it went; a failed one never reaches the customer.
  it("takes an order with a refund on its way, and refuses a failed one", () => {
    const refunded = (status: string) => ({
      ...paidOnlineOrder(),
      payment: {
        ...paidOnlineOrder().payment,
        refunds: [
          {
            way: "paymob",
            online: { method: "card", cardLast4: "4242" },
            amount: 5_000,
            status,
            at: "2026-12-25T09:00:00.000Z",
          },
        ],
        refunded: 5_000,
        kept: 0,
      },
    });
    expect(orderViewSchema.parse(refunded("pending"))).toEqual(refunded("pending"));
    expect(orderViewSchema.safeParse(refunded("failed")).success).toBe(false);
  });

  // T022 (feature 004): an order paid online, its payment with its way; 003's shape is refused.
  it("takes an order paid online with its payment, and refuses 003's payment shape", () => {
    expect(orderViewSchema.parse(paidOnlineOrder())).toEqual(paidOnlineOrder());
    expect(
      orderViewSchema.safeParse({
        ...testOrder(),
        payment: { method: "cash_on_delivery", paid: false, toPay: 69_500 },
      }).success,
    ).toBe(false);
  });

  // T022 (feature 004, contracts/store-api.md): placing online answers Paymob's page and until when.
  it("takes the online place answer", () => {
    const online = {
      paymobUrl: "https://accept.paymob.com/unifiedcheckout/?a=1",
      until: "2026-12-24T12:32:00.000Z",
    };
    expect(onlineSchema.parse(online)).toEqual(online);
    expect(onlineSchema.safeParse({ ...online, paymobUrl: "not a page" }).success).toBe(false);
    expect(onlineSchema.safeParse({ until: online.until }).success).toBe(false);
  });

  it("takes each state of the bag's payment", () => {
    for (const state of [
      { state: "none" },
      { state: "failed" },
      { state: "pending", until: "2026-12-24T12:32:00.000Z" },
      { state: "placed", orderId: "order_01", number: 1043, pageKey: "k" },
    ]) {
      expect(paymentStateSchema.parse(state)).toEqual(state);
    }
    expect(paymentStateSchema.safeParse({ state: "paid" }).success).toBe(false);
    expect(paymentStateSchema.safeParse({ state: "placed", orderId: "order_01" }).success).toBe(
      false,
    );
  });

  // Feature 005 US2: the courier's link opens from the page, so nothing but a web address is taken.
  it("takes the delivery day with its hours and courier, and refuses a link that is not https", () => {
    const delivery = {
      ...{ day: "2027-01-06", from: "10:00", to: "14:00" },
      courier: { name: "Bosta", link: "https://bosta.example/track/7" },
    };
    const planned = testOrder({ delivery });
    expect(orderViewSchema.parse(planned)).toEqual(planned);
    const alone = testOrder({ delivery: { ...delivery, from: null, to: null, courier: null } });
    expect(orderViewSchema.parse(alone)).toEqual(alone);
    for (const wrong of [
      { ...delivery, day: "6 January" },
      { ...delivery, courier: { name: "Bosta", link: "javascript:alert(1)" } },
      { ...delivery, courier: { name: "Bosta", link: "http://bosta.example" } },
      undefined,
    ]) {
      expect(orderViewSchema.safeParse({ ...testOrder(), delivery: wrong }).success).toBe(false);
    }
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
