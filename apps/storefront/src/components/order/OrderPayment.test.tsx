import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { paidOnlineOrder, testOrder } from "@/test/order";
import { OrderPayment } from "./OrderPayment";

// T024, T048 (feature 004, FR-016, FR-024; "Payments the team records", question 5 A, Adel, 25 Dec
// 2026): the order page's payment block. Every payment with its way, amount and day, a removed one
// struck through, then what is paid and still to pay (contracts/money.md examples 6 and 7); cash on
// delivery with no payment yet as in feature 003; nothing to pay once cancelled.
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
});
