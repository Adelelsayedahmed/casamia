import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { paidOnlineOrder, testOrder } from "@/test/order";
import { OrderPayment } from "./OrderPayment";

// T024, T048 (feature 004, FR-016, FR-024; "Payments the team records", question 5 A, Adel, 25 Dec
// 2026): the order page's payment block. Every payment with its way, amount and day, a removed one
// struck through, then what is paid and still to pay (contracts/money.md examples 6 and 7); cash on
// delivery with no payment yet as in feature 003; nothing to pay once cancelled. T095 (phase 4,
// FR-024): refunds with where each went and whether it was sent, what was refunded, and what a
// cancelled order keeps (examples 11, 15 and 18).
type Payment = ReturnType<typeof testOrder>["payment"];
const draw = (locale: "en" | "ar", payment: Payment, cancelled = false) =>
  renderIn(
    locale,
    <OrderPayment payment={payment} cancelled={cancelled} className="block" titleClassName="t" />,
  );
const lines = () => [...document.querySelectorAll("p")].map((p) => p.textContent);
const struck = () => [...document.querySelectorAll("s")].map((s) => s.textContent);
const online = paidOnlineOrder().payment;
const [card] = online.payments as [Payment["payments"][number]];
const cash = {
  way: "cash_showroom" as const,
  online: null,
  amount: 10_000,
  paidOn: "2026-12-24",
  removed: false,
};

describe("OrderPayment", () => {
  it.each([
    [
      "en",
      ["Paid online", "Card ending 4242 EGP 69,500", "24 Dec 2026", "Paid EGP 69,500"],
      "Payment",
    ],
    [
      "ar",
      ["مدفوع أونلاين", "بطاقة تنتهي بـ 4242 69,500 ج.م", "24 ديسمبر 2026", "تم الدفع 69,500 ج.م"],
      "الدفع",
    ],
  ] as const)("says how and when an order paid online was paid (%s)", (locale, shown, title) => {
    draw(locale, online);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(title);
    expect(lines()).toEqual(shown);
  });

  it.each([
    ["en", "wallet", "Mobile wallet EGP 69,500"],
    ["ar", "valu", "valU 69,500 ج.م"],
  ] as const)("names the way when there is no card (%s, %s)", (locale, method, shown) => {
    draw(locale, { ...online, payments: [{ ...card, online: { method, cardLast4: null } }] });
    expect(lines()).toContain(shown);
  });

  it.each([
    [
      "en",
      [
        "Cash on delivery",
        "Cash at the showroom EGP 10,000",
        "24 Dec 2026",
        "Cash at the showroom EGP 10,000",
        "24 Dec 2026 · Removed",
        "Paid EGP 10,000",
        "Still to pay EGP 30,000",
      ],
      ["Cash at the showroom", "EGP 10,000"],
    ],
    [
      "ar",
      [
        "الدفع عند الاستلام",
        "نقدًا في المعرض 10,000 ج.م",
        "24 ديسمبر 2026",
        "نقدًا في المعرض 10,000 ج.م",
        "24 ديسمبر 2026 · أُلغيت",
        "تم الدفع 10,000 ج.م",
        "المتبقي 30,000 ج.م",
      ],
      ["نقدًا في المعرض", "10,000 ج.م"],
    ],
  ] as const)(
    "lists payments, a removed one struck through, then paid and left (%s)",
    (locale, shown, removed) => {
      draw(locale, {
        ...testOrder().payment,
        method: "cash_on_delivery",
        payments: [cash, { ...cash, removed: true }],
        paid: 10_000,
        stillToPay: 30_000,
        request: null,
      });
      expect(lines()).toEqual(shown);
      expect(struck()).toEqual(removed);
    },
  );

  it.each([
    ["en", ["Card at the showroom", "Cash on delivery", "Bank transfer"]],
    ["ar", ["بالبطاقة في المعرض", "نقدًا عند الاستلام", "تحويل بنكي"]],
  ] as const)(
    "names each way the team records, and nothing left once paid (%s)",
    (locale, names) => {
      draw(locale, {
        ...testOrder().payment,
        method: "cash_on_delivery",
        payments: (["card_machine", "cash_on_delivery", "bank_transfer"] as const).map((way) => ({
          ...cash,
          way,
        })),
        paid: 30_000,
        stillToPay: 0,
        request: null,
      });
      expect(
        screen.getAllByRole("listitem").map((item) => item.querySelector("span")?.textContent),
      ).toEqual(names);
      expect(lines()).toHaveLength(8);
      expect(lines().at(-1)).toBe(locale === "en" ? "Paid EGP 30,000" : "تم الدفع 30,000 ج.م");
    },
  );

  it("reads cash on delivery with no payment yet as in feature 003", () => {
    draw("en", testOrder().payment);
    expect(lines()).toEqual(["Cash on delivery", "To pay on delivery: EGP 69,500"]);
  });

  it("has nothing to pay once cancelled", () => {
    draw("en", online, true);
    expect(lines()).toEqual([
      "Paid online",
      "Card ending 4242 EGP 69,500",
      "24 Dec 2026",
      "Nothing to pay",
    ]);
  });

  describe("refunds", () => {
    const back = {
      way: "paymob" as const,
      online: { method: "card" as const, cardLast4: "4242" },
      amount: 48_650,
      status: "sent" as const,
      at: "2026-12-25T09:00:00.000Z",
    };
    const transfer = { ...back, way: "bank_transfer" as const, online: null, amount: 20_000 };
    /** Example 11: cancelled with 30% kept. */
    const kept: Payment = { ...online, refunds: [back], refunded: 48_650, kept: 20_850 };

    it.each([
      [
        "en",
        [
          "Paid online",
          "Card ending 4242 EGP 69,500",
          "24 Dec 2026",
          "Refund · Card ending 4242 − EGP 48,650",
          "25 Dec 2026 · Sent",
          "Refunded EGP 48,650",
          "Kept by Casamia EGP 20,850",
          "Nothing to pay",
        ],
      ],
      [
        "ar",
        [
          "مدفوع أونلاين",
          "بطاقة تنتهي بـ 4242 69,500 ج.م",
          "24 ديسمبر 2026",
          "استرداد · بطاقة تنتهي بـ 4242 − 48,650 ج.م",
          "25 ديسمبر 2026 · تم الإرسال",
          "تم استرداده 48,650 ج.م",
          "ما احتفظت به كازاميا 20,850 ج.م",
          "لا يوجد ما تدفعه",
        ],
      ],
    ] as const)("a cancelled order: what came back and what is kept (%s)", (locale, shown) => {
      draw(locale, kept, true);
      expect(lines()).toEqual(shown);
    });

    it.each([
      ["en", ["Refund · Mobile wallet", "On its way", "Refund · Bank transfer", "On its way"]],
      [
        "ar",
        ["استرداد · محفظة موبايل", "في الطريق إليك", "استرداد · تحويل بنكي", "في الطريق إليك"],
      ],
    ] as const)(
      "one not sent yet is on its way, and counts once it is (%s)",
      (locale, [wallet, first, bank, second]) => {
        draw(
          locale,
          {
            ...online,
            refunds: [
              { ...back, online: { method: "wallet", cardLast4: null }, status: "pending" },
              { ...transfer, status: "to_send" },
            ],
            kept: 0,
          },
          true,
        );
        const items = screen.getAllByRole("listitem").slice(1);
        expect(items[0]?.textContent).toContain(wallet);
        expect(items[0]?.textContent).toContain(first);
        expect(items[1]?.textContent).toContain(bank);
        expect(items[1]?.textContent).toContain(second);
        // Nothing refunded yet, nothing kept: only that there is nothing to pay.
        expect(lines().slice(-1)).toEqual([
          locale === "en" ? "Nothing to pay" : "لا يوجد ما تدفعه",
        ]);
        expect(lines()).toHaveLength(8);
      },
    );

    it("money given back on an order that goes on: paid, then refunded (example 15)", () => {
      draw("en", { ...online, refunds: [{ ...back, amount: 5_000 }], refunded: 5_000 });
      expect(lines().slice(-2)).toEqual(["Paid EGP 69,500", "Refunded EGP 5,000"]);
    });
  });
});
