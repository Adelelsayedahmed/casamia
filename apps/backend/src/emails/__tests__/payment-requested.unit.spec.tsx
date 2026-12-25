import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  PaymentRequestedEmail,
  type PaymentRequestedProps,
  paymentRequestedSubject,
  whatsappText,
} from "../payment-requested";
import { wordsOf } from "./example-order";

// T069 (feature 004), US2, FR-008, contracts/emails.md "Payment requested", Adel's picks (25 Dec
// 2026): the amount and why, what is left for delivery, the pay link and until when it works, and
// the order's page, in both languages; and the message the team sends on WhatsApp (pick B).
// contracts/money.md example 2: 25,547 of 85,158.
const PAY = "http://localhost:3000/en/pay/preq_1/key";
const ORDER = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<PaymentRequestedProps> = {}): PaymentRequestedProps => ({
  locale: "en",
  number: 1045,
  name: "Karim Adly",
  amount: 25_547,
  rest: 59_611,
  until: "2027-01-01",
  payLink: PAY,
  link: ORDER,
  ...changes,
});
const html = (p: PaymentRequestedProps) => render(<PaymentRequestedEmail {...p} />);

describe("Payment requested", () => {
  beforeAll(loadTexts);

  it("says how much, why, what is left and until when, with both links, in English", async () => {
    expect(paymentRequestedSubject(props())).toBe("A payment to start your order 1045");
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain(
      "Hello Karim. To start your order, please pay EGP 25,547. The rest, EGP 59,611, you pay on delivery. Pay EGP 25,547",
    );
    expect(words).toContain(
      "The link works until 1 January 2027. For any question, or to pay at the showroom, message us on WhatsApp.",
    );
    expect(page).toContain(`href="${PAY}"`);
    expect(page).toContain(`href="${ORDER}"`);
  });

  it("runs right to left in Arabic, with Western digits", async () => {
    const arabic = props({ locale: "ar", name: "كريم عدلي" });
    expect(paymentRequestedSubject(arabic)).toBe("دفعة لبدء تنفيذ طلبك 1045");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain(
      "أهلًا كريم. لبدء تنفيذ طلبك، برجاء دفع 25,547 ج.م. والباقي، 59,611 ج.م، تدفعه عند الاستلام. ادفع 25,547 ج.م",
    );
    expect(words).toContain("الرابط صالح حتى 1 يناير 2027.");
    expect(words).not.toMatch(/[٠-٩]/);
  });

  it("says nothing is left when it asks for everything", async () => {
    const all = props({ amount: 85_158, rest: 0 });
    expect(wordsOf(await html(all))).toContain("Nothing is left to pay on delivery.");
    expect(wordsOf(await html({ ...all, locale: "ar" }))).toContain(
      "ولن يتبقى شيء لتدفعه عند الاستلام.",
    );
    for (const locale of ["en", "ar"] as const) {
      expect(whatsappText({ ...all, locale })).not.toMatch(/The rest|والباقي/);
    }
  });
});

describe("the WhatsApp message", () => {
  beforeAll(loadTexts);

  it("says who writes, the amount, the rest, the link and until when, in English", () => {
    expect(whatsappText(props())).toBe(
      [
        "Hello Karim, this is Casamia.",
        "Your order 1045 is ready to go to our workshop. To start it, please pay EGP 25,547. The rest, EGP 59,611, you pay on delivery.",
        `Pay on Paymob’s secure page:\n${PAY}`,
        "The link works until 1 January. Any question, just reply here.",
      ].join("\n\n"),
    );
  });

  it("and in Arabic", () => {
    const text = whatsappText(props({ locale: "ar", name: "كريم عدلي" }));
    expect(text).toContain("أهلًا كريم، معك كازاميا.");
    expect(text).toContain("برجاء دفع 25,547 ج.م. والباقي، 59,611 ج.م، تدفعه عند الاستلام.");
    expect(text).toContain(PAY);
    expect(text).toContain("الرابط صالح حتى 1 يناير.");
  });
});
