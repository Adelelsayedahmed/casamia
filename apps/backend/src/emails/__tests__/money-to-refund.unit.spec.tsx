import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  MoneyToRefundEmail,
  type MoneyToRefundProps,
  moneyToRefundSubject,
} from "../money-to-refund";
import { wordsOf } from "./example-order";

// T021, US1, contracts/emails.md "Money to refund", to the team in English, plain like "New order"
// (Adel's pick, 24 Dec 2026): the number, the customer, how much more was paid than the order
// costs and why, the order's total, what was paid, what to refund, and the order in the back office.
const LINK = "http://localhost:9000/app/orders/order_1";
const props = (changes: Partial<MoneyToRefundProps> = {}): MoneyToRefundProps => ({
  number: 1043,
  name: "Mona Hassan",
  why: "twice_online",
  total: 69_500,
  paid: 139_000,
  owedBack: 69_500,
  link: LINK,
  ...changes,
});
const html = (p: MoneyToRefundProps) => render(<MoneyToRefundEmail {...p} />);

describe("Money to refund", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(moneyToRefundSubject(props())).toBe("Money to refund: order 1043");
  });

  it("says how much more was paid and why, the figures, and links the order", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("Money to refund: order 1043");
    expect(words).toContain(
      "Order 1043 (Mona Hassan) has EGP 69,500 more than it costs: it was paid twice online.",
    );
    expect(words).toContain("Order total EGP 69,500");
    expect(words).toContain("Paid EGP 139,000");
    expect(words).toContain("To refund EGP 69,500");
    expect(words).toContain("Refund it through Paymob to the same card or wallet.");
    expect(words).toContain("Open the order");
  });

  it("says why when the order was paid another way first", async () => {
    const words = wordsOf(await html(props({ why: "paid_already" })));
    expect(words).toContain(
      "Order 1043 (Mona Hassan) has EGP 69,500 more than it costs: it was paid online after it was already paid.",
    );
  });

  // T093 (phase 4): one that failed after the team had left the panel.
  it("says when Paymob did not make a refund, and what the team can do", async () => {
    const words = wordsOf(await html(props({ why: "refund_failed" })));
    expect(words).toContain(
      "Order 1043 (Mona Hassan) has EGP 69,500 more than it costs: Paymob did not make a refund on it.",
    );
    expect(words).toContain(
      "On the order's “Casamia order” panel, try it again or send it by bank transfer.",
    );
    expect(words).not.toContain("to the same card or wallet");
  });

  it("says why when the order was cancelled", async () => {
    const words = wordsOf(
      await html(props({ why: "cancelled", total: 0, paid: 69_500, owedBack: 69_500 })),
    );
    expect(words).toContain(
      "Order 1043 (Mona Hassan) has EGP 69,500 more than it costs: it was paid after it was cancelled.",
    );
    expect(words).toContain("Order total EGP 0");
    expect(words).toContain("Paid EGP 69,500");
  });
});
