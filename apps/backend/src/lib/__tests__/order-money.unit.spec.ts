import { describe, expect, it } from "@jest/globals";
import {
  bankTransferAllowed,
  keptAllowed,
  keptOf,
  offeredAmount,
  type OnlinePaid,
  orderMoney,
  type OrderMoney,
  type OrderMoneyInput,
  poundsFromPiasters,
  refundableNow,
  refundableOnline,
  refundOnCancelling,
  refundOnReturning,
  refundReason,
  type RefundRow,
} from "../order-money";

// T006: specs/004-paymob-payments/contracts/money.md, every rule and all 20 examples. Money code:
// 100% coverage (constitution V). Each example also checks rule 9 of "Amounts":
// net + still to pay − owed back − held = costs, to the pound (SC-004).

const order = (input: Partial<OrderMoneyInput> & { total: number }): OrderMoney =>
  orderMoney({
    ...{ cancelled: false, kept: null, captures: [], removed: [], refunds: [], returned: [] },
    ...input,
  });

function rule9(money: OrderMoney) {
  expect(money.net + money.stillToPay - money.owedBack - money.held).toBe(money.costs);
}

/** The columns of the contract's table: paid, refunded, costs, still to pay, owed back. */
function expectRow(money: OrderMoney, [paid, refunded, costs, stillToPay, owedBack]: number[]) {
  expect({
    paid: money.paid,
    refunded: money.refunded,
    costs: money.costs,
    stillToPay: money.stillToPay,
    owedBack: money.owedBack,
  }).toEqual({ paid, refunded, costs, stillToPay, owedBack });
  rule9(money);
}

const sent = (amount: number, reason: RefundRow["reason"]) => ({
  amount,
  reason,
  status: "sent" as const,
});

describe("contracts/money.md examples", () => {
  it("1: Mona's 69,500 paid online in full", () => {
    const money = order({ total: 69_500, captures: [69_500] });
    expectRow(money, [69_500, 0, 69_500, 0, 0]);
    expect(money.paidInFull).toBe(true);
  });

  it("2: Karim's 85,158, 30% offered (25,547) and paid through the link", () => {
    const before = order({ total: 85_158 });
    expect(offeredAmount({ total: 85_158, money: before })).toBe(25_547);
    const money = order({ total: 85_158, captures: [25_547] });
    expectRow(money, [25_547, 0, 85_158, 59_611, 0]);
    expect(money.paidInFull).toBe(false);
  });

  it("3: example 2, then 59,611 collected on delivery", () => {
    expectRow(order({ total: 85_158, captures: [25_547, 59_611] }), [85_158, 0, 85_158, 0, 0]);
  });

  it("4: 85,158 with 75,158 paid: the offer is what is still to pay, 10,000", () => {
    const money = order({ total: 85_158, captures: [75_158] });
    expectRow(money, [75_158, 0, 85_158, 10_000, 0]);
    expect(offeredAmount({ total: 85_158, money })).toBe(10_000);
  });

  it("5: 1,005 cash on delivery: 30% of it, 301.5, offered as 302", () => {
    const money = order({ total: 1_005 });
    expectRow(money, [0, 0, 1_005, 1_005, 0]);
    expect(offeredAmount({ total: 1_005, money })).toBe(302);
  });

  it("6: Nadia's 40,000: 10,000 cash at the showroom, then 30,000 by card machine", () => {
    expectRow(order({ total: 40_000, captures: [10_000] }), [10_000, 0, 40_000, 30_000, 0]);
    expectRow(order({ total: 40_000, captures: [10_000, 30_000] }), [40_000, 0, 40_000, 0, 0]);
  });

  it("7: 10,000 recorded twice by mistake, one removed", () => {
    const money = order({ total: 40_000, captures: [10_000, 10_000], removed: [10_000] });
    expectRow(money, [10_000, 0, 40_000, 30_000, 0]);
  });

  it("8: example 1 paid twice (two tabs): 69,500 owed back, flagged", () => {
    const money = order({ total: 69_500, captures: [69_500, 69_500] });
    expectRow(money, [139_000, 0, 69_500, 0, 69_500]);
    expect(money.paidInFull).toBe(true);
  });

  it("9: example 8, the second 69,500 refunded through Paymob as overpaid", () => {
    const money = order({
      total: 69_500,
      captures: [69_500, 69_500],
      refunds: [sent(69_500, "overpaid")],
    });
    expectRow(money, [139_000, 69_500, 69_500, 0, 0]);
  });

  it("10: example 1 cancelled, nothing kept, 69,500 back through Paymob", () => {
    const money = order({
      total: 69_500,
      cancelled: true,
      kept: 0,
      captures: [69_500],
      refunds: [sent(69_500, "cancelled")],
    });
    expectRow(money, [69_500, 69_500, 0, 0, 0]);
    expect(money.paidInFull).toBe(false);
  });

  it("11: example 1 cancelled, 30% kept: up to 20,850, and 48,650 back through Paymob", () => {
    expect(
      keptAllowed({
        total: 69_500,
        money: order({ total: 69_500, captures: [69_500] }),
        productionStarted: true,
      }),
    ).toBe(20_850);
    const money = order({
      total: 69_500,
      cancelled: true,
      kept: 20_850,
      captures: [69_500],
      refunds: [sent(48_650, "cancelled")],
    });
    expectRow(money, [69_500, 48_650, 20_850, 0, 0]);
  });

  it("12: 10,000 cash, cancelled, nothing kept: 10,000 held to send by bank transfer", () => {
    const money = order({
      total: 40_000,
      cancelled: true,
      kept: 0,
      captures: [10_000],
      refunds: [{ amount: 10_000, reason: "cancelled", status: "to_send" }],
    });
    expectRow(money, [10_000, 0, 0, 0, 0]);
    expect(money.held).toBe(10_000);
    expect(money.net).toBe(10_000);
  });

  it("13: example 12, the transfer recorded as sent", () => {
    const money = order({
      total: 40_000,
      cancelled: true,
      kept: 0,
      captures: [10_000],
      refunds: [sent(10_000, "cancelled")],
    });
    expectRow(money, [10_000, 10_000, 0, 0, 0]);
    expect(money.held).toBe(0);
  });

  it("14: example 2 cancelled: kept allowed up to 25,547, all of what was paid", () => {
    expect(
      keptAllowed({
        total: 85_158,
        money: order({ total: 85_158, captures: [25_547] }),
        productionStarted: true,
      }),
    ).toBe(25_547);
    const money = order({ total: 85_158, cancelled: true, kept: 25_547, captures: [25_547] });
    expectRow(money, [25_547, 0, 25_547, 0, 0]);
  });

  it("15: example 1, 5,000 given back through Paymob as goodwill", () => {
    const money = order({
      total: 69_500,
      captures: [69_500],
      refunds: [sent(5_000, "given_back")],
    });
    expectRow(money, [69_500, 5_000, 64_500, 0, 0]);
  });

  it("16: example 2, 1,000 given back through Paymob", () => {
    const money = order({
      total: 85_158,
      captures: [25_547],
      refunds: [sent(1_000, "given_back")],
    });
    expectRow(money, [25_547, 1_000, 84_158, 59_611, 0]);
  });

  it("17: example 10, but Paymob refuses the refund: 69,500 owed back again", () => {
    const money = order({
      total: 69_500,
      cancelled: true,
      kept: 0,
      captures: [69_500],
      refunds: [{ amount: 69_500, reason: "cancelled", status: "failed" }],
    });
    expectRow(money, [69_500, 0, 0, 0, 69_500]);
    expect(money.held).toBe(0);
  });

  it("18: 30,000 cash and 39,500 online, cancelled: 39,500 back through Paymob, 30,000 by transfer", () => {
    expect(
      refundOnCancelling({
        net: 69_500,
        kept: 0,
        online: [{ id: "pay_online", amount: 39_500, back: 0, method: "card" }],
      }),
    ).toEqual({ paymob: [{ id: "pay_online", amount: 39_500 }], bankTransfer: 30_000 });
    const money = order({
      total: 69_500,
      cancelled: true,
      kept: 0,
      captures: [30_000, 39_500],
      refunds: [
        sent(39_500, "cancelled"),
        { amount: 30_000, reason: "cancelled", status: "to_send" },
      ],
    });
    expectRow(money, [69_500, 39_500, 0, 0, 0]);
  });

  it("19: example 2, a late second 25,547 through a replaced link, recorded on the order", () => {
    expectRow(order({ total: 85_158, captures: [25_547, 25_547] }), [51_094, 0, 85_158, 34_064, 0]);
  });

  it("20: an amount from Paymob that doesn't divide by 100 is refused", () => {
    expect(poundsFromPiasters(6_950_000)).toBe(69_500);
    expect(poundsFromPiasters(6_950_050)).toBeNull();
    expect(poundsFromPiasters(-100)).toBeNull();
    expect(poundsFromPiasters(1.5)).toBeNull();
    expect(poundsFromPiasters(Number.NaN)).toBeNull();
  });
});

describe("Amounts", () => {
  it("counts every refund that is on its way as held, and a failed one nowhere", () => {
    const money = order({
      total: 69_500,
      captures: [69_500, 69_500],
      refunds: [
        { amount: 20_000, reason: "overpaid", status: "pending" },
        { amount: 10_000, reason: "overpaid", status: "to_send" },
        { amount: 5_000, reason: "overpaid", status: "failed" },
      ],
    });
    expect(money.held).toBe(30_000);
    expect(money.refunded).toBe(0);
    expect(money.owedBack).toBe(39_500);
    rule9(money);
  });

  it("does not take a given back refund off the cost until it is sent", () => {
    const money = order({
      total: 69_500,
      captures: [69_500],
      refunds: [{ amount: 5_000, reason: "given_back", status: "pending" }],
    });
    expect(money.costs).toBe(69_500);
    expect(money.held).toBe(5_000);
    expect(money.stillToPay).toBe(0);
    expect(money.owedBack).toBe(0);
  });

  it("a cancelled order with no amount kept costs nothing", () => {
    const money = order({ total: 69_500, cancelled: true, kept: null });
    expect(money.costs).toBe(0);
    expect(money.paidInFull).toBe(false);
  });

  it("a cancelled order asks for nothing, also when more went back than should have", () => {
    // Paymob made a refund it was taken to have refused, after a bank transfer of the same money.
    const money = order({
      total: 69_500,
      cancelled: true,
      kept: 20_000,
      captures: [69_500],
      refunds: [sent(49_500, "cancelled"), sent(49_500, "cancelled")],
    });
    expect(money).toMatchObject({ net: -29_500, costs: 20_000, stillToPay: 0, owedBack: 0 });
    expect(money.paidInFull).toBe(false);
  });

  it("an order never costs less than nothing, cut to less than was given back", () => {
    const money = order({
      total: 3_000,
      captures: [69_500],
      refunds: [sent(5_000, "given_back")],
    });
    expect(money).toMatchObject({ costs: 0, net: 64_500, stillToPay: 0, owedBack: 64_500 });
    rule9(money);
  });

  it("an order paid in part is not paid in full", () => {
    expect(order({ total: 1_000, captures: [999] }).paidInFull).toBe(false);
  });

  it("refuses amounts that are negative or not whole", () => {
    expect(() => order({ total: -1 })).toThrow(
      "The order's total must be a whole number of pounds from 0 (got -1)",
    );
    expect(() => order({ total: 1.5 })).toThrow("The order's total");
    expect(() => order({ total: 10, captures: [-5] })).toThrow("A capture must be a whole number");
    expect(() => order({ total: 10, removed: [0.5] })).toThrow(
      "A removed payment must be a whole number",
    );
    expect(() => order({ total: 10, cancelled: true, kept: -2 })).toThrow(
      "The amount kept must be a whole number",
    );
    expect(() =>
      order({ total: 10, refunds: [{ amount: Number.NaN, reason: "overpaid", status: "sent" }] }),
    ).toThrow("A refund must be a whole number");
  });
});

describe("The amount asked for", () => {
  it("offers the share of the total, rounded half up, but never more than is still to pay", () => {
    const money = order({ total: 85_158 });
    expect(offeredAmount({ total: 85_158, money, sharePercent: 30 })).toBe(25_547);
    expect(offeredAmount({ total: 85_158, money, sharePercent: 50 })).toBe(42_579);
    expect(offeredAmount({ total: 85_158, money, sharePercent: 100 })).toBe(85_158);
    expect(offeredAmount({ total: 3, money: order({ total: 3 }), sharePercent: 50 })).toBe(2);
  });

  it("uses 30% when the share is not set", () => {
    expect(
      offeredAmount({ total: 85_158, money: order({ total: 85_158 }), sharePercent: null }),
    ).toBe(25_547);
  });

  it("offers nothing when nothing is still to pay or the order is cancelled", () => {
    expect(
      offeredAmount({ total: 69_500, money: order({ total: 69_500, captures: [69_500] }) }),
    ).toBeNull();
    expect(
      offeredAmount({ total: 69_500, money: order({ total: 69_500, cancelled: true, kept: 0 }) }),
    ).toBeNull();
  });

  it("refuses a share that is not a whole percentage from 1 to 100", () => {
    const money = order({ total: 100 });
    expect(() => offeredAmount({ total: 100, money, sharePercent: 0 })).toThrow(
      "The share must be a whole percentage from 1 to 100 (got 0)",
    );
    expect(() => offeredAmount({ total: 100, money, sharePercent: 101 })).toThrow("The share");
    expect(() => offeredAmount({ total: 100, money, sharePercent: 12.5 })).toThrow("The share");
  });
});

describe("Kept on cancellation", () => {
  it("reads what a cancelled order keeps from its metadata, none when not a number", () => {
    expect(keptOf({ cancel_kept: 25_547 })).toBe(25_547);
    expect(keptOf({ cancel_kept: 0 })).toBe(0);
    expect(keptOf({ cancel_kept: "25547" })).toBeNull();
    expect(keptOf({ locale: "ar" })).toBeNull();
    expect(keptOf(null)).toBeNull();
  });

  it("allows up to 30% of the total, rounded down, and never more than was paid less refunds", () => {
    expect(
      keptAllowed({
        total: 85_158,
        money: order({ total: 85_158, captures: [85_158] }),
        productionStarted: true,
      }),
    ).toBe(25_547);
    expect(
      keptAllowed({
        total: 99,
        money: order({ total: 99, captures: [99] }),
        productionStarted: true,
      }),
    ).toBe(29);
    expect(
      keptAllowed({
        total: 69_500,
        money: order({ total: 69_500, captures: [69_500], refunds: [sent(60_000, "given_back")] }),
        productionStarted: true,
      }),
    ).toBe(9_500);
    expect(
      keptAllowed({ total: 69_500, money: order({ total: 69_500 }), productionStarted: true }),
    ).toBe(0);
  });

  it("32 to 34: nothing before production, or when nothing is made; then as before", () => {
    const paid = { total: 69_500, money: order({ total: 69_500, captures: [69_500] }) };
    // 32: never started. 34: everything from stock, so it never does.
    expect(keptAllowed({ ...paid, productionStarted: false })).toBe(0);
    // 33: started once, then moved back to Placed.
    expect(keptAllowed({ ...paid, productionStarted: true })).toBe(20_850);
  });

  it("keeps none of the money on its way back", () => {
    const pending = { amount: 65_000, reason: "given_back", status: "pending" } as const;
    expect(
      keptAllowed({
        total: 69_500,
        money: order({ total: 69_500, captures: [69_500], refunds: [pending] }),
        productionStarted: true,
      }),
    ).toBe(4_500);
  });

  it("refunds online money first, newest first, then the rest by bank transfer", () => {
    expect(
      refundOnCancelling({
        net: 60_000,
        kept: 5_000,
        online: [
          { id: "new", amount: 20_000, back: 5_000, method: "card" },
          { id: "old", amount: 30_000, back: 0, method: "wallet" },
        ],
      }),
    ).toEqual({
      paymob: [
        { id: "new", amount: 15_000 },
        { id: "old", amount: 30_000 },
      ],
      bankTransfer: 10_000,
    });
  });

  it("stops at what is to go back, and leaves out a payment with nothing left on it", () => {
    expect(
      refundOnCancelling({
        net: 69_500,
        kept: 20_850,
        online: [
          { id: "done", amount: 10_000, back: 10_000, method: "card" },
          { id: "one", amount: 69_500, back: 0, method: "card" },
          { id: "two", amount: 5_000, back: 0, method: "card" },
        ],
      }),
    ).toEqual({ paymob: [{ id: "one", amount: 48_650 }], bankTransfer: 0 });
  });

  it("sends a seven payment back whole or not at all", () => {
    expect(
      refundOnCancelling({
        net: 10_000,
        kept: 4_000,
        online: [{ id: "kiosk", amount: 10_000, back: 0, method: "seven" }],
      }),
    ).toEqual({ paymob: [], bankTransfer: 6_000 });
    expect(
      refundOnCancelling({
        net: 10_000,
        kept: 0,
        online: [{ id: "kiosk", amount: 10_000, back: 0, method: "seven" }],
      }),
    ).toEqual({ paymob: [{ id: "kiosk", amount: 10_000 }], bankTransfer: 0 });
  });

  it("sends nothing back when everything is kept", () => {
    expect(
      refundOnCancelling({
        net: 20_850,
        kept: 20_850,
        online: [{ id: "p", amount: 69_500, back: 48_650, method: "card" }],
      }),
    ).toEqual({ paymob: [], bankTransfer: 0 });
  });

  it("refuses to keep more than is paid", () => {
    expect(() => refundOnCancelling({ net: 100, kept: 101, online: [] })).toThrow(
      "The amount kept (101) is more than was paid less refunds (100)",
    );
  });
});

describe("Refunds", () => {
  it("allows up to what is left on an online payment, and a seven payment whole only", () => {
    expect(refundableOnline({ amount: 69_500, back: 0, method: "card" })).toEqual({
      max: 69_500,
      wholeOnly: false,
    });
    expect(refundableOnline({ amount: 69_500, back: 20_000, method: "apple_pay" })).toEqual({
      max: 49_500,
      wholeOnly: false,
    });
    expect(refundableOnline({ amount: 10_000, back: 0, method: "seven" })).toEqual({
      max: 10_000,
      wholeOnly: true,
    });
    expect(refundableOnline({ amount: 10_000, back: 10_000, method: "seven" })).toEqual({
      max: 0,
      wholeOnly: true,
    });
    expect(refundableOnline({ amount: 10_000, back: 3_000, method: "seven" })).toEqual({
      max: 0,
      wholeOnly: true,
    });
  });

  it("sends back up to what is owed back while anything is, on an order cancelled or not", () => {
    const card = { id: "pay_1", amount: 69_500, back: 0, method: "card" } as const;
    const twice = order({ total: 69_500, captures: [69_500, 20_000] });
    expect(refundableNow(twice, card)).toEqual({ max: 20_000, wholeOnly: false });
    // Never more than is left on the payment itself.
    expect(refundableNow(twice, { ...card, back: 60_000 })).toEqual({
      max: 9_500,
      wholeOnly: false,
    });
    const cancelled = { total: 69_500, cancelled: true, captures: [69_500] };
    expect(refundableNow(order({ ...cancelled, kept: 20_850 }), card).max).toBe(48_650);
    // Everything owed is on its way: nothing more goes back on a cancelled order.
    expect(
      refundableNow(
        order({
          ...cancelled,
          kept: 0,
          refunds: [{ amount: 69_500, reason: "cancelled", status: "to_send" }],
        }),
        card,
      ).max,
    ).toBe(0);
  });

  it("gives money back up to what is left of what was paid", () => {
    const card = { id: "pay_1", amount: 69_500, back: 0, method: "card" } as const;
    expect(refundableNow(order({ total: 69_500, captures: [69_500] }), card).max).toBe(69_500);
    // Paid twice, the second 69,500 on its way back by bank transfer: only the first is left.
    expect(
      refundableNow(
        order({
          total: 69_500,
          captures: [69_500, 69_500],
          refunds: [{ amount: 69_500, reason: "overpaid", status: "to_send" }],
        }),
        { ...card, amount: 139_000 },
      ).max,
    ).toBe(69_500);
  });

  it("sends a seven payment back only when all of it may go back", () => {
    const seven = { id: "pay_1", amount: 10_000, back: 0, method: "seven" } as const;
    expect(refundableNow(order({ total: 10_000, captures: [10_000, 10_000] }), seven)).toEqual({
      max: 10_000,
      wholeOnly: true,
    });
    expect(refundableNow(order({ total: 10_000, captures: [10_000, 4_000] }), seven)).toEqual({
      max: 0,
      wholeOnly: true,
    });
  });

  it("gives the reason: cancelled, overpaid when owed back, otherwise given back", () => {
    const cancelled = order({ total: 10, cancelled: true, kept: 0, captures: [10] });
    expect(refundReason(cancelled, 10)).toBe("cancelled");
    expect(refundReason(order({ total: 10, captures: [10, 10] }), 10)).toBe("overpaid");
    expect(refundReason(order({ total: 10, captures: [10] }), 1)).toBe("given_back");
    // Made in Paymob's dashboard, for more than is owed back: nothing is asked for again.
    expect(refundReason(order({ total: 10, captures: [10, 2] }), 5)).toBe("given_back");
  });

  it("allows a bank transfer only for money owed back or a cancelled order's rest", () => {
    expect(bankTransferAllowed(order({ total: 10, captures: [10, 10] }))).toBe(10);
    expect(bankTransferAllowed(order({ total: 10, captures: [10] }))).toBe(0);
    expect(
      bankTransferAllowed(order({ total: 40_000, cancelled: true, kept: 0, captures: [10_000] })),
    ).toBe(10_000);
  });
});

// Feature 005 T099: specs/005-back-office/contracts/money.md, examples 21 to 31. What is offered is
// return-rules.unit.spec.ts's; here, what goes back once the Owner settles it, and what the order then
// costs. Each also checks rule 9.
describe("a return settled (feature 005)", () => {
  type Split = ReturnType<typeof refundOnReturning>;
  const card = (amount: number, back = 0) =>
    ({ id: "card", amount, back, method: "card" }) as const;
  /** The refunds a split makes, sent, on their way or failed. */
  const made = (
    { paymob, bankTransfer }: Split,
    status: RefundRow["status"] = "sent",
  ): RefundRow[] =>
    [...paymob.map(({ amount }) => amount), bankTransfer]
      .filter((amount) => amount > 0)
      .map((amount) => ({ amount, reason: "returned", status }));
  /** 4 cushions at 1,200 and 1,500 for the delivery, paid online. */
  const cushions = { total: 6_300, captures: [6_300] };
  const settle = (
    input: Partial<OrderMoneyInput> & { total: number },
    amount: number,
    online: OnlinePaid[] = [card(6_300)],
  ) => {
    const split = refundOnReturning({ money: order(input), amount, online });
    const returned = [...(input.returned ?? []), amount];
    const after = (status?: RefundRow["status"]) =>
      order({ ...input, returned, refunds: [...(input.refunds ?? []), ...made(split, status)] });
    return { split, after };
  };
  const byCard = (amount: number) => ({ paymob: [{ id: "card", amount }], bankTransfer: 0 });
  const NOTHING = { paymob: [], bankTransfer: 0 };

  it.each([
    ["21: 900 for two cushions, less the trip", 900, 5_400],
    ["22: 2,400 for two, brought to the showroom", 2_400, 3_900],
    ["23: everything, 6,300 with the delivery", 6_300, 0],
    ["25: 2,400, one of them faulty", 2_400, 3_900],
  ])("%s, through Paymob", (_, amount, costs) => {
    const { split, after } = settle(cushions, amount);
    expect(split).toEqual(byCard(amount));
    expectRow(after(), [6_300, amount, costs, 0, 0]);
    // While Paymob works on it, nothing is owed or asked for.
    expectRow(after("pending"), [6_300, 0, costs, 0, 0]);
  });

  it("24: nothing for one cushion that costs less than the trip", () => {
    const { split, after } = settle(cushions, 0);
    expect(split).toEqual(NOTHING);
    expectRow(after(), [6_300, 0, 6_300, 0, 0]);
  });

  it("26: 333, 333 and 334 for three pieces that cost 1,000", () => {
    let input = {
      ...{ total: 1_000, captures: [1_000] },
      ...{ returned: [] as number[], refunds: [] as RefundRow[] },
    };
    for (const [amount, costs] of [
      [333, 667],
      [333, 334],
      [334, 0],
    ] as const) {
      const back = 1_000 - order(input).costs;
      const { split, after } = settle(input, amount, [card(1_000, back)]);
      expect(split).toEqual(byCard(amount));
      expectRow(after(), [1_000, back + amount, costs, 0, 0]);
      input = {
        ...input,
        returned: [...input.returned, amount],
        refunds: [...input.refunds, ...made(split)],
      };
    }
  });

  it("27: 5,000 of an order with 3,000 paid lowers what is still to pay, and sends nothing", () => {
    const { split, after } = settle({ total: 10_000, captures: [3_000] }, 5_000, []);
    expect(split).toEqual(NOTHING);
    expectRow(after(), [3_000, 0, 5_000, 2_000, 0]);
  });

  it("28: with 8,000 paid in cash, 3,000 goes back by bank transfer", () => {
    const { split, after } = settle({ total: 10_000, captures: [8_000] }, 5_000, []);
    expect(split).toEqual({ paymob: [], bankTransfer: 3_000 });
    expectRow(after("to_send"), [8_000, 0, 5_000, 0, 0]);
    expectRow(after(), [8_000, 3_000, 5_000, 0, 0]);
  });

  it("29: refused by Paymob, 2,400 stays owed back", () => {
    const { after } = settle(cushions, 2_400);
    expectRow(after("failed"), [6_300, 0, 3_900, 0, 2_400]);
  });

  it("30: after 500 was given back, 2,400 more", () => {
    const { split, after } = settle({ ...cushions, refunds: [sent(500, "given_back")] }, 2_400, [
      card(6_300, 500),
    ]);
    expect(split).toEqual(byCard(2_400));
    expectRow(after(), [6_300, 2_900, 3_400, 0, 0]);
  });

  it("31: everything after 500 was given back: 5,800 at most", () => {
    const given = { ...cushions, refunds: [sent(500, "given_back")] };
    const online = [card(6_300, 500)];
    expect(() => refundOnReturning({ money: order(given), amount: 6_300, online })).toThrow(
      "The return (6300) is more than the order costs (5800)",
    );
    const { split, after } = settle(given, 5_800, online);
    expect(split).toEqual(byCard(5_800));
    expectRow(after(), [6_300, 6_300, 0, 0, 0]);
  });

  it("leaves what was owed back before to its own refund", () => {
    // Paid twice: 1,000 is owed back, and is not the return's to send.
    const { split, after } = settle({ total: 6_300, captures: [6_300, 1_000] }, 2_400);
    expect(split).toEqual(byCard(2_400));
    expectRow(after(), [7_300, 2_400, 3_900, 0, 1_000]);
  });

  it("goes back to the newest payment first, a seven payment whole or not at all, then by transfer", () => {
    const seven = { id: "seven", amount: 5_000, back: 0, method: "seven" } as const;
    const { split } = settle({ total: 9_000, captures: [2_000, 5_000, 2_000] }, 4_500, [
      seven,
      { ...card(2_000), id: "older" },
    ]);
    expect(split).toEqual({ paymob: [{ id: "older", amount: 2_000 }], bankTransfer: 2_500 });
  });

  it("takes only a whole amount from 0", () => {
    for (const amount of [-1, 10.5, Number.NaN]) {
      expect(() => refundOnReturning({ money: order(cushions), amount, online: [] })).toThrow(
        RangeError,
      );
    }
    expect(() => order({ total: 10, returned: [-1] })).toThrow("A return must be a whole number");
  });
});
