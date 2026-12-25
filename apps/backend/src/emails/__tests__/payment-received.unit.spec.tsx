import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  PaymentReceivedEmail,
  type PaymentReceivedProps,
  paymentReceivedSubject,
} from "../payment-received";
import { wordsOf } from "./example-order";

// T046 (feature 004), US3, FR-022, contracts/emails.md "Payment received", Adel's pick A (25 Dec
// 2026): how it was paid and when, what is paid so far and what is still to pay (contracts/money.md
// example 6), "Paid in full" once nothing is, and "View your order"; in both languages.
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<PaymentReceivedProps> = {}): PaymentReceivedProps => ({
  locale: "en",
  number: 1044,
  name: "Nadia Fathy",
  way: "cash_showroom",
  online: null,
  amount: 10_000,
  paidOn: "2026-12-24",
  paid: 10_000,
  stillToPay: 30_000,
  cancelled: false,
  link: LINK,
  ...changes,
});
const html = (p: PaymentReceivedProps) => render(<PaymentReceivedEmail {...p} />);

describe("Payment received", () => {
  beforeAll(loadTexts);

  it("says what came in, how and when, and what is left, in English", async () => {
    expect(paymentReceivedSubject(props())).toBe("We received your payment for order 1044");
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain("Thank you, Nadia");
    expect(words).toContain("We received EGP 10,000 for your order 1044.");
    expect(words).toContain(
      "How Cash at the showroom Date 24 December Paid so far EGP 10,000 Still to pay EGP 30,000",
    );
    expect(words).not.toContain("Paid in full");
    expect(page).toContain(`href="${LINK}"`);
    expect(words).toContain("View your order");
  });

  it("says it is paid in full once nothing is left", async () => {
    const last = props({ way: "card_machine", amount: 30_000, paid: 40_000, stillToPay: 0 });
    const words = wordsOf(await html(last));
    expect(words).toContain("We received EGP 30,000 for your order 1044.");
    expect(words).toContain(
      "How Card at the showroom Date 24 December Paid in full · EGP 40,000 View your order",
    );
    expect(words).not.toContain("Still to pay");
  });

  it.each([
    ["en", "cash_on_delivery", "Cash on delivery"],
    ["en", "bank_transfer", "Bank transfer"],
    ["ar", "cash_showroom", "نقدًا في المعرض"],
    ["ar", "card_machine", "بالبطاقة في المعرض"],
    ["ar", "cash_on_delivery", "نقدًا عند الاستلام"],
    ["ar", "bank_transfer", "تحويل بنكي"],
  ] as const)("names each way (%s, %s)", async (locale, way, name) => {
    expect(wordsOf(await html(props({ locale, way })))).toContain(name);
  });

  it.each([
    ["en", { method: "card", cardLast4: "4242" }, "How Card ending 4242 Date 26 December"],
    ["en", { method: "wallet", cardLast4: null }, "How Mobile wallet Date 26 December"],
    ["ar", { method: "valu", cardLast4: null }, "طريقة الدفع valU التاريخ 26 ديسمبر"],
  ] as const)("says how one asked for was paid online (%s, %j)", async (locale, online, text) => {
    const paid = props({ locale, way: "online", online, paidOn: "2026-12-26T10:00:00.000Z" });
    expect(wordsOf(await html(paid))).toContain(text);
  });

  it("on an order cancelled meanwhile, says what came in and nothing about the rest", async () => {
    const words = wordsOf(await html(props({ cancelled: true, stillToPay: 0 })));
    expect(words).toContain("Paid so far EGP 10,000 View your order");
    expect(words).not.toContain("Paid in full");
    expect(words).not.toContain("Still to pay");
  });

  it("runs right to left in Arabic, with Western digits", async () => {
    const arabic = props({ locale: "ar", name: "نادية فتحي" });
    expect(paymentReceivedSubject(arabic)).toBe("استلمنا دفعتك للطلب 1044");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("شكرًا، نادية");
    expect(words).toContain("استلمنا 10,000 ج.م لطلبك رقم 1044.");
    expect(words).toContain(
      "طريقة الدفع نقدًا في المعرض التاريخ 24 ديسمبر المدفوع حتى الآن 10,000 ج.م المتبقي 30,000 ج.م",
    );
    expect(words).not.toMatch(/[٠-٩]/);
  });
});
