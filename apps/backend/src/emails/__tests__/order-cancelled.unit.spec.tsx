import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  OrderCancelledEmail,
  type OrderCancelledProps,
  orderCancelledSubject,
} from "../order-cancelled";
import { example1, wordsOf } from "./example-order";

// T066 and T075, US3 and US4, contracts/emails.md "Order cancelled", Adel's pick A (22 Dec 2026):
// that the order is cancelled and there is nothing to pay, "as you asked" when it followed the
// customer's request, and "View your order". T093 (feature 004 phase 4, FR-017): with money paid on
// it, what was paid, what Casamia keeps and what comes back and how (examples 11, 12 and 18).
const LINK = "http://localhost:3000/en/orders/order_1/key";
const cancelled = { ...example1, status: "cancelled" as const, statusAt: "2026-12-24T09:00:00Z" };
const props = (changes: Partial<OrderCancelledProps> = {}): OrderCancelledProps => ({
  locale: "en",
  order: cancelled,
  link: LINK,
  asked: false,
  ...changes,
});
const html = (p: OrderCancelledProps) => render(<OrderCancelledEmail {...p} />);

/** Cancelled with this money on it. */
const paidOrder = (changes: Partial<typeof cancelled.payment>) => ({
  ...cancelled,
  payment: { ...cancelled.payment, paid: 69_500, stillToPay: 0, ...changes },
});
const toCard = {
  way: "paymob" as const,
  online: { method: "card" as const, cardLast4: "4242" },
  amount: 48_650,
  status: "pending" as const,
  at: "2026-12-24T09:00:00Z",
};
const byTransfer = {
  ...toCard,
  way: "bank_transfer" as const,
  online: null,
  amount: 30_000,
  status: "to_send" as const,
};

describe("Order cancelled, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(orderCancelledSubject(props())).toBe("Your order 1042 is cancelled");
  });

  it("says the team cancelled it, with nothing to pay, and links to the order's page", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("Your order 1042 is cancelled");
    expect(words).toContain(
      "We've cancelled your order 1042. There is nothing to pay. For any question, message us on WhatsApp.",
    );
    expect(words).not.toContain("As you asked");
    expect(words).toContain("View your order");
    expect(words).toContain(
      "Questions? Message us on WhatsApp. Casamia, furniture made in our own workshop.",
    );
  });

  it("says “as you asked” when it followed the customer's request", async () => {
    const words = wordsOf(await html(props({ asked: true })));
    expect(words).toContain(
      "As you asked, we've cancelled your order 1042. There is nothing to pay.",
    );
    expect(words).not.toContain("We've cancelled");
  });

  it("with money paid: what was paid, what is kept, and what comes back to the card", async () => {
    const words = wordsOf(
      await html(props({ asked: true, order: paidOrder({ refunds: [toCard], kept: 20_850 }) })),
    );
    expect(words).toContain("As you asked, we've cancelled your order 1042.");
    expect(words).not.toContain("nothing to pay");
    expect(words).toContain("You paid EGP 69,500");
    expect(words).toContain("Kept by Casamia EGP 20,850");
    expect(words).toContain("Comes back to you To your card ending 4242 EGP 48,650");
    expect(words).toContain("It usually takes 5 to 14 working days to show on your side.");
    expect(words).not.toContain("account details");
  });

  it("nothing kept: leaves that out, and says each way it comes back, refunds counted once", async () => {
    const words = wordsOf(
      await html(
        props({
          order: paidOrder({
            refunds: [{ ...toCard, amount: 39_500, status: "sent" }, byTransfer],
            refunded: 39_500,
            kept: 0,
          }),
        }),
      ),
    );
    expect(words).toContain(
      "We've cancelled your order 1042. For any question, message us on WhatsApp.",
    );
    expect(words).toContain("You paid EGP 69,500");
    expect(words).not.toContain("Kept by Casamia");
    expect(words).toContain("To your card ending 4242 EGP 39,500");
    expect(words).toContain("By bank transfer EGP 30,000");
    expect(words).toContain("For the bank transfer, we'll message you for your account details.");
  });

  it("all of it kept: nothing comes back", async () => {
    const words = wordsOf(await html(props({ order: paidOrder({ paid: 20_850, kept: 20_850 }) })));
    expect(words).toContain("You paid EGP 20,850");
    expect(words).toContain("Kept by Casamia EGP 20,850");
    expect(words).not.toContain("Comes back to you");
    expect(words).not.toContain("working days");
  });
});

describe("Order cancelled, in Arabic", () => {
  beforeAll(loadTexts);

  it("runs right to left, in Arabic, in both cases", async () => {
    const arabic = props({ locale: "ar" });
    expect(orderCancelledSubject(arabic)).toBe("تم إلغاء طلبك رقم 1042");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    expect(wordsOf(page)).toContain(
      "ألغينا طلبك رقم 1042، ولا يوجد ما تدفعه. لأي سؤال، راسلنا على واتساب.",
    );
    expect(wordsOf(await html(props({ locale: "ar", asked: true })))).toContain(
      "كما طلبت، ألغينا طلبك رقم 1042، ولا يوجد ما تدفعه.",
    );
  });

  it("says what was paid, kept and comes back", async () => {
    const order = paidOrder({ refunds: [toCard, byTransfer], kept: 1_000 });
    const words = wordsOf(await html(props({ locale: "ar", order })));
    expect(words).toContain("ألغينا طلبك رقم 1042. لأي سؤال، راسلنا على واتساب.");
    expect(words).toContain("ما دفعته 69,500 ج.م");
    expect(words).toContain("ما احتفظت به كازاميا 1,000 ج.م");
    expect(words).toContain("يعود إليك إلى بطاقتك المنتهية بـ 4242 48,650 ج.م");
    expect(words).toContain("بتحويل بنكي 30,000 ج.م");
    expect(words).toContain("يظهر المبلغ لديك عادةً خلال 5 إلى 14 يوم عمل.");
    expect(words).toContain("للتحويل البنكي، سنراسلك لمعرفة بيانات حسابك.");
  });
});
