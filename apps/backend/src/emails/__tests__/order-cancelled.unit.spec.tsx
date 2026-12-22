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
// customer's request, and "View your order".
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
});
