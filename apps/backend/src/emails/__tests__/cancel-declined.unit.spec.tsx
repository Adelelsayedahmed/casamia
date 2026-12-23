import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import {
  CancelDeclinedEmail,
  type CancelDeclinedProps,
  cancelDeclinedSubject,
} from "../cancel-declined";
import { loadTexts } from "../format";
import { wordsOf } from "./example-order";

// T075, US4, contracts/emails.md "Cancellation declined", Adel's pick A (22 Dec 2026): that the
// order goes on, WhatsApp for questions, and "View your order".
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<CancelDeclinedProps> = {}): CancelDeclinedProps => ({
  locale: "en",
  number: 1042,
  link: LINK,
  ...changes,
});
const html = (p: CancelDeclinedProps) => render(<CancelDeclinedEmail {...p} />);

describe("Cancellation declined", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject, in both languages", () => {
    expect(cancelDeclinedSubject(props())).toBe("About your request to cancel order 1042");
    expect(cancelDeclinedSubject(props({ locale: "ar" }))).toBe("بخصوص طلب إلغاء طلبك رقم 1042");
  });

  it("says the order goes on, with WhatsApp for questions and the order's page", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("Your order goes on");
    expect(words).toContain(
      "We couldn't cancel your order 1042, so it goes on as planned. For any question, message us on WhatsApp.",
    );
    expect(words).toContain("View your order");
  });

  it("runs right to left in Arabic", async () => {
    const page = await html(props({ locale: "ar" }));
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("طلبك مستمر");
    expect(words).toContain(
      "لم نتمكن من إلغاء طلبك رقم 1042، وسيستمر كما هو مخطط. لأي سؤال، راسلنا على واتساب.",
    );
  });
});
