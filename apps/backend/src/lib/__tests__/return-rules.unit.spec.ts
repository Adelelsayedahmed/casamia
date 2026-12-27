import { describe, expect, it } from "@jest/globals";
import type { ReturnItem } from "../../modules/return-request/values";
import {
  type AskedItem,
  type AskedReturn,
  canReturn,
  comesTo,
  daysAfter,
  deliveryIn,
  offerFor,
  pricedItems,
  quantityLeft,
  reasonsFor,
  refundDue,
  type SoldLine,
} from "../return-rules";

// Feature 005 T099, US6, FR-033, FR-034, FR-038, FR-040, contracts/money.md "A return's amount" and
// "A return's last day": what can be returned, until which day in Egypt, and what is offered for it.
// What goes back once it is settled is order-money.unit.spec.ts's.
const sold = (id: string, quantity: number, paid: number): SoldLine => ({
  ...{ id, quantity, delivered: quantity, paid, madeToOrder: false },
});
const cushions = sold("cushions", 4, 4_800);
const sofa: SoldLine = { ...sold("sofa", 1, 68_000), madeToOrder: true };
const item = (
  lineId: string,
  quantity: number,
  reason: ReturnItem["reason"] = "changed_mind",
  paid = 0,
): ReturnItem => ({ lineId, quantity, reason, paid, condition: null, sellAgain: null });
const asked = (
  items: ReturnItem[],
  status: AskedReturn["status"] = "sent",
  delivery = 0,
): AskedReturn => ({ status, items, delivery });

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

  it("leaves out a piece added to the order after the delivery", () => {
    const oneMore: SoldLine = { ...cushions, quantity: 5, paid: 6_000 };
    const added: SoldLine = { ...sofa, delivered: 0 };
    expect([oneMore, added].map((line) => quantityLeft(line, []))).toEqual([4, 0]);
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
  type Asked = Omit<Parameters<typeof offerFor>[0], "items">;
  const offer = (items: AskedItem[], changes: Partial<Asked> = {}) => {
    const order: Asked = {
      ...{ lines: [cushions], returns: [], backBy: "collected" },
      ...{ feeToday: 1_500, deliveryPaid: 1_500 },
      ...changes,
    };
    return offerFor({ ...order, items: pricedItems(items, order) });
  };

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
    const lines = [sold("line", 3, 1_000)];
    const one = (...before: number[]) =>
      offer([item("line", 1)], {
        ...{ lines, backBy: "showroom" },
        returns: before.map((paid) => asked([item("line", 1, "faulty", paid)], "refunded")),
      }).offered;
    expect([one(), one(333), one(333, 333)]).toEqual([333, 333, 334]);
    // The second was declined after the third was told 334, and is asked for again: 1,000 in all.
    expect(one(333, 334)).toBe(333);
    // One that was declined counts for nothing.
    expect(
      offer([item("line", 3)], {
        ...{ lines, backBy: "showroom" },
        returns: [asked([item("line", 2, "faulty", 666)], "declined")],
      }).offered,
    ).toBe(1_000);
  });

  it("27 to 30: what was paid for the pieces, however the order was paid", () => {
    const lines = [sold("pair", 2, 10_000)];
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

  it("adds it with one return only, whichever is declined and asked for again", () => {
    const lines = [cushions, sofa];
    const rest = [item("sofa", 1, "wrong_piece")];
    const all = [item("cushions", 4, "faulty")];
    // The sofa's return was told the delivery; the cushions' was declined, and is asked for again.
    const told = asked(rest, "accepted", 1_500);
    const declined = asked(all, "declined");
    expect(offer(all, { lines, returns: [declined, told] }).delivery).toBe(0);
    // It is the sofa's that was declined: the next one to make the order whole has it.
    const again = [asked(all, "accepted"), asked(rest, "declined", 1_500)];
    expect(offer(rest, { lines, returns: again }).delivery).toBe(1_500);
    // The Owner gave back 1,000 of it before: only the rest is left.
    expect(offer(rest, { lines, returns: [asked(all, "refunded", 1_000)] }).delivery).toBe(500);
  });

  it("takes the pieces delivered as the whole order, whatever was added to it since", () => {
    const lines = [cushions, { ...sofa, delivered: 0 }];
    expect(offer([item("cushions", 4, "faulty")], { lines }).delivery).toBe(1_500);
  });

  it("is never below nothing on a line whose price was lowered since", () => {
    const returns = [asked([item("cushions", 2, "faulty", 2_400)], "refunded")];
    const lines = [{ ...cushions, paid: 2_400 }];
    expect(offer([item("cushions", 1, "faulty")], { lines, returns }).offered).toBe(0);
  });
});

describe("what it comes to once its pieces are back (rule 5)", () => {
  // Three stools at 2,000, delivered for 1,500 and all faulty, each asked for by itself.
  const lines = [sold("stools", 3, 6_000)];
  const one = (status: AskedReturn["status"], delivery = 0) => ({
    ...asked([item("stools", 1, "faulty", 2_000)], status, delivery),
    offered: 2_000 + delivery,
  });
  const settling = (request: ReturnType<typeof one>, others: AskedReturn[]) => ({
    ...{ lines, request, others, deliveryPaid: 1_500 },
  });

  it("is what they were told when the whole order is back", () => {
    const others = [one("received"), one("refunded")];
    expect(comesTo(settling(one("received", 1_500), others))).toBe(3_500);
    expect(comesTo(settling(one("received"), [one("received", 1_500), one("refunded")]))).toBe(
      2_000,
    );
  });

  it.each([
    ["was declined", "declined"],
    ["is not back", "accepted"],
    ["waits for an answer", "sent"],
  ] as const)("is without the delivery while another %s", (_, status) => {
    const others = [one("received"), one(status)];
    expect(comesTo(settling(one("received", 1_500), others))).toBe(2_000);
  });

  it("has the delivery on the one that makes the order whole after all", () => {
    // The one that was told it went first, without it.
    const others = [one("refunded"), one("refunded")];
    expect(comesTo(settling(one("received"), others))).toBe(3_500);
  });

  it("keeps how much of the amount was the delivery, for the ones after it", () => {
    const told = settling(one("received", 1_500), [one("received"), one("refunded")]);
    expect(deliveryIn(3_500, told)).toBe(1_500);
    expect(deliveryIn(2_600, told)).toBe(600);
    expect(deliveryIn(1_800, told)).toBe(0);
    // The Owner typed more than the pieces and the delivery.
    expect(deliveryIn(9_000, told)).toBe(1_500);
    // Another return has it already.
    expect(deliveryIn(3_500, settling(one("received"), [one("refunded", 1_500)]))).toBe(0);
  });
});
