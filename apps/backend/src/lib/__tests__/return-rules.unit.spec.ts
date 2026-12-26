import { describe, expect, it } from "@jest/globals";
import type { ReturnItem } from "../../modules/return-request/values";
import {
  type AskedReturn,
  canReturn,
  daysAfter,
  offerFor,
  quantityLeft,
  reasonsFor,
  refundDue,
  type SoldLine,
} from "../return-rules";

// Feature 005 T099, US6, FR-033, FR-034, FR-038, FR-040, contracts/money.md "A return's amount" and
// "A return's last day": what can be returned, until which day in Egypt, and what is offered for it.
// What goes back once it is settled is order-money.unit.spec.ts's.
const cushions: SoldLine = { id: "cushions", quantity: 4, paid: 4_800, madeToOrder: false };
const sofa: SoldLine = { id: "sofa", quantity: 1, paid: 68_000, madeToOrder: true };
const item = (
  lineId: string,
  quantity: number,
  reason: ReturnItem["reason"] = "changed_mind",
): ReturnItem => ({ lineId, quantity, reason, condition: null, sellAgain: null });
const asked = (items: ReturnItem[], status: AskedReturn["status"] = "sent"): AskedReturn => ({
  status,
  items,
});

describe("until when, and why", () => {
  const deliveredDay = "2027-01-06";
  const on = (today: string, madeToOrder = false) =>
    reasonsFor({ madeToOrder }, { deliveredDay, today });

  it("takes any reason for a piece from stock up to and including day 14, then two up to day 30", () => {
    for (const today of ["2027-01-06", "2027-01-20"]) {
      expect(on(today)).toEqual(["changed_mind", "faulty", "wrong_piece"]);
    }
    for (const today of ["2027-01-21", "2027-02-05"]) {
      expect(on(today)).toEqual(["faulty", "wrong_piece"]);
    }
    expect(on("2027-02-06")).toEqual([]);
  });

  it("never takes a change of mind for a piece made to order", () => {
    expect(on("2027-01-06", true)).toEqual(["faulty", "wrong_piece"]);
    expect(on("2027-02-06", true)).toEqual([]);
  });

  it("counts days over the end of a month and of a year", () => {
    expect(daysAfter("2026-12-26", 14)).toBe("2027-01-09");
    expect(daysAfter("2027-02-26", 30)).toBe("2027-03-28");
  });

  it("has the refund due 7 days after the pieces came back", () => {
    expect(refundDue("2026-12-28")).toBe("2027-01-04");
  });
});

describe("how many are left", () => {
  it("leaves out what is asked for already, in any return but a declined one", () => {
    expect(quantityLeft(cushions, [])).toBe(4);
    const returns = [
      asked([item("cushions", 1)], "refunded"),
      asked([item("cushions", 2), item("sofa", 1, "faulty")], "accepted"),
      asked([item("cushions", 1)], "declined"),
    ];
    expect(quantityLeft(cushions, returns)).toBe(1);
    expect(quantityLeft(sofa, returns)).toBe(0);
  });
});

describe("what can be asked for", () => {
  const allowed = [
    { lineId: "cushions", quantityLeft: 2, reasons: ["changed_mind", "faulty"] as const },
    { lineId: "sofa", quantityLeft: 1, reasons: ["faulty"] as const },
  ];

  it("takes lines of the order within what is left, each with a reason it takes", () => {
    expect(canReturn([item("cushions", 2), item("sofa", 1, "faulty")], allowed)).toBe(true);
  });

  it.each([
    ["more than is left", [item("cushions", 3)]],
    ["a reason it doesn't take", [item("sofa", 1)]],
    ["a line that isn't the order's", [item("other", 1)]],
    ["the same line twice", [item("cushions", 1), item("cushions", 1, "faulty")]],
  ])("refuses %s", (_, items) => {
    expect(canReturn(items, allowed)).toBe(false);
  });
});

describe("what is offered (examples 21 to 31)", () => {
  const offer = (items: ReturnItem[], changes: Partial<Parameters<typeof offerFor>[0]> = {}) =>
    offerFor({
      lines: [cushions],
      returns: [],
      items,
      backBy: "collected",
      feeToday: 1_500,
      deliveryPaid: 1_500,
      ...changes,
    });

  it("21: 2 cushions, changed mind, collected: less the trip", () => {
    expect(offer([item("cushions", 2)])).toEqual({
      ...{ pieces: 2_400, tripFee: 1_500, delivery: 0, offered: 900 },
    });
  });

  it("22: brought to the showroom: nothing taken off", () => {
    expect(offer([item("cushions", 2)], { backBy: "showroom" })).toEqual({
      ...{ pieces: 2_400, tripFee: 0, delivery: 0, offered: 2_400 },
    });
  });

  it("23 and 31: all 4, faulty: with the first delivery, and no trip", () => {
    expect(offer([item("cushions", 4, "faulty")])).toEqual({
      ...{ pieces: 4_800, tripFee: 0, delivery: 1_500, offered: 6_300 },
    });
  });

  it("24: 1 cushion, changed mind, collected: never below nothing", () => {
    expect(offer([item("cushions", 1)])).toMatchObject({ tripFee: 1_500, offered: 0 });
  });

  it("25: one of them faulty: no trip for any", () => {
    const lines = [cushions, { ...cushions, id: "more" }];
    const items = [item("cushions", 1, "faulty"), item("more", 1)];
    expect(offer(items, { lines })).toMatchObject({ tripFee: 0, offered: 2_400 });
  });

  it("26: a line of 3 that cost 1,000: 333, 333, then what is left of it", () => {
    const line = { id: "line", quantity: 3, paid: 1_000, madeToOrder: false };
    const one = (before: number) =>
      offer([item("line", 1)], {
        lines: [line],
        backBy: "showroom",
        returns: Array.from({ length: before }, () => asked([item("line", 1)], "refunded")),
      }).offered;
    expect([one(0), one(1), one(2)]).toEqual([333, 333, 334]);
    // One that was declined counts for nothing.
    expect(
      offer([item("line", 3)], {
        lines: [line],
        backBy: "showroom",
        returns: [asked([item("line", 2)], "declined")],
      }).offered,
    ).toBe(1_000);
  });

  it("27 to 30: what was paid for the pieces, however the order was paid", () => {
    const lines = [{ id: "pair", quantity: 2, paid: 10_000, madeToOrder: false }];
    expect(offer([item("pair", 1)], { lines, backBy: "showroom", deliveryPaid: 0 }).offered).toBe(
      5_000,
    );
  });

  it("takes nothing for the trip to a governorate without a fee", () => {
    expect(offer([item("cushions", 2)], { feeToday: null })).toMatchObject({
      ...{ tripFee: 0, offered: 2_400 },
    });
  });

  it("adds the first delivery once: with the return that completes the order, if all of it was wrong", () => {
    const lines = [cushions, sofa];
    const first = asked([item("cushions", 4, "faulty")], "refunded");
    const rest = [item("sofa", 1, "wrong_piece")];
    expect(offer([item("cushions", 4, "faulty")], { lines }).delivery).toBe(0);
    expect(offer(rest, { lines, returns: [first] })).toMatchObject({
      ...{ delivery: 1_500, offered: 69_500 },
    });
    // A change of mind among them: the first delivery was not for nothing.
    const mind = asked([item("cushions", 4)], "refunded");
    expect(offer(rest, { lines, returns: [mind] }).delivery).toBe(0);
    // None was paid.
    expect(offer(rest, { lines, returns: [first], deliveryPaid: 0 }).delivery).toBe(0);
  });
});
