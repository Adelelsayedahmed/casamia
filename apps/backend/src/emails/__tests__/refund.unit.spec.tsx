import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { RefundEmail, type RefundProps, refundSubject } from "../refund";
import { wordsOf } from "./example-order";

// T093 (feature 004 phase 4), US4 scenario 5, FR-022, contracts/emails.md "Refund": how much went
// back, how and when, how long it usually takes, and "View your order", in both languages.
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<RefundProps> = {}): RefundProps => ({
  locale: "en",
  number: 1042,
  amount: 48_650,
  way: "paymob",
  online: { method: "card", cardLast4: "4242" },
  sentOn: "2026-12-24T22:30:00.000Z",
  returned: false,
  link: LINK,
  ...changes,
});
const html = (p: RefundProps) => render(<RefundEmail {...p} />);
const words = async (changes: Partial<RefundProps> = {}) => wordsOf(await html(props(changes)));

describe("Refund, in English", () => {
  beforeAll(loadTexts);

  it("through Paymob: the amount, the card, the day in Egypt and how long it takes", async () => {
    expect(refundSubject(props())).toBe("Your refund for order 1042");
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const said = wordsOf(page);
    expect(said).toContain("Your refund is on its way");
    expect(said).toContain("We sent EGP 48,650 back to you for your order 1042.");
    expect(said).toContain("Amount EGP 48,650");
    expect(said).toContain("How To your card ending 4242");
    expect(said).toContain("Date 25 December");
    expect(said).toContain("It usually takes 5 to 14 working days to show on your side.");
    expect(said).toContain("View your order");
  });

  // Feature 005 T102.
  it("for pieces they returned", async () => {
    expect(await words({ returned: true })).toContain(
      "We sent EGP 48,650 back to you for the pieces you returned from your order 1042.",
    );
    expect(await words({ returned: true, locale: "ar" })).toContain(
      "مقابل القطع التي أرجعتها من طلبك رقم 1042.",
    );
  });

  it("by bank transfer", async () => {
    const said = await words({ way: "bank_transfer", online: null });
    expect(said).toContain("How By bank transfer");
    expect(said).toContain("A bank transfer usually arrives within a few working days.");
    expect(said).not.toContain("5 to 14");
  });

  it.each([
    ["card", "To your card"],
    ["apple_pay", "To your card, through Apple Pay"],
    ["wallet", "To your mobile wallet"],
    ["valu", "Through valU"],
    ["souhoola", "Through souhoola"],
    ["seven", "Through seven"],
  ] as const)("names %s as the customer knows it", async (method, how) => {
    expect(await words({ online: { method, cardLast4: null } })).toContain(`How ${how} Date`);
  });
});

describe("Refund, in Arabic", () => {
  beforeAll(loadTexts);

  it("runs right to left, for both ways", async () => {
    const arabic = props({ locale: "ar" });
    expect(refundSubject(arabic)).toBe("استرداد مبلغ من طلبك رقم 1042");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const said = wordsOf(page);
    expect(said).toContain("مبلغك في طريقه إليك");
    expect(said).toContain("أعدنا إليك 48,650 ج.م من طلبك رقم 1042.");
    expect(said).toContain("الطريقة إلى بطاقتك المنتهية بـ 4242");
    expect(said).toContain("التاريخ 25 ديسمبر");
    expect(said).toContain("يظهر المبلغ لديك عادةً خلال 5 إلى 14 يوم عمل.");
    const transfer = await words({ locale: "ar", way: "bank_transfer", online: null });
    expect(transfer).toContain("الطريقة بتحويل بنكي");
    expect(transfer).toContain("يصل التحويل البنكي عادةً خلال أيام عمل قليلة.");
  });
});
