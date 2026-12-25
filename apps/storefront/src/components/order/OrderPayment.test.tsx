import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { paidOnlineOrder, testOrder } from "@/test/order";
import { OrderPayment } from "./OrderPayment";

// T024 (feature 004, FR-016, FR-024; "Paying online", question 5 A): the order page's payment
// block. Paid online: "Paid online", each kept online payment with its way and day, and "Paid";
// cash on delivery as in feature 003; nothing to pay once cancelled.
type Payment = ReturnType<typeof testOrder>["payment"];
const draw = (locale: "en" | "ar", payment: Payment, cancelled = false) =>
  renderIn(
    locale,
    <OrderPayment payment={payment} cancelled={cancelled} className="block" titleClassName="t" />,
  );
const lines = () => [...document.querySelectorAll("p")].map((p) => p.textContent);
const online = paidOnlineOrder().payment;
const [card] = online.payments as [Payment["payments"][number]];
const cash = {
  way: "cash_on_delivery" as const,
  online: null,
  amount: 1,
  paidOn: "2026-12-24T10:04:00.000Z",
  removed: false,
};

describe("OrderPayment", () => {
  it.each([
    ["en", ["Paid online", "Card ending 4242 · 24 Dec 2026", "Paid: EGP 69,500"]],
    ["ar", ["مدفوع أونلاين", "بطاقة تنتهي بـ 4242 · 24 ديسمبر 2026", "تم الدفع: 69,500 ج.م"]],
  ] as const)("says how and when an order paid online was paid (%s)", (locale, shown) => {
    draw(locale, online);
    expect(screen.getByRole("heading", { level: 3 }).textContent).toBe(
      locale === "en" ? "Payment" : "الدفع",
    );
    expect(lines()).toEqual(shown);
  });

  it("names the way when there is no card, and lists only the online payments kept", () => {
    draw("en", {
      ...online,
      payments: [
        { ...card, online: { method: "wallet", cardLast4: null } },
        { ...card, online: { method: "card", cardLast4: "1111" }, removed: true },
        cash,
      ],
    });
    expect(lines()).toEqual(["Paid online", "Mobile wallet · 24 Dec 2026", "Paid: EGP 69,500"]);
  });

  it("keeps a way's own name, as Paymob writes it", () => {
    draw("ar", { ...online, payments: [{ ...card, online: { method: "valu", cardLast4: null } }] });
    expect(lines()).toContain("valU · 24 ديسمبر 2026");
  });

  it("reads cash on delivery as in feature 003: what is left to pay, or paid", () => {
    const view = draw("en", testOrder().payment);
    expect(lines()).toEqual(["Cash on delivery", "To pay on delivery: EGP 69,500"]);
    view.unmount();
    draw("en", { method: "cash_on_delivery", payments: [cash], paid: 69_500, stillToPay: 0 });
    expect(lines()).toEqual(["Cash on delivery", "Paid: EGP 69,500"]);
  });

  it("has nothing to pay once cancelled", () => {
    draw("en", online, true);
    expect(lines()).toEqual(["Paid online", "Card ending 4242 · 24 Dec 2026", "Nothing to pay"]);
  });
});
