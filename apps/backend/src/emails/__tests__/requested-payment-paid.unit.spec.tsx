import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  RequestedPaymentPaidEmail,
  type RequestedPaymentPaidProps,
  requestedPaymentPaidSubject,
} from "../requested-payment-paid";
import { wordsOf } from "./example-order";

// T069 (feature 004), US2, FR-023, contracts/emails.md "Requested payment paid", to the team in
// English (Adel's pick, 25 Dec 2026): who paid, how much and how, the figures of contracts/money.md
// example 2, and the order in the back office.
const props: RequestedPaymentPaidProps = {
  number: 1045,
  name: "Karim Adly",
  amount: 25_547,
  online: { method: "card", cardLast4: "4242" },
  total: 85_158,
  paid: 25_547,
  stillToPay: 59_611,
  link: "http://localhost:9000/app/orders/order_1",
};

describe("Requested payment paid", () => {
  beforeAll(loadTexts);

  it("tells the team who paid, how, and what is left", async () => {
    expect(requestedPaymentPaidSubject(props)).toBe("Requested payment paid: order 1045");
    const page = await render(<RequestedPaymentPaidEmail {...props} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${props.link}"`);
    const words = wordsOf(page);
    expect(words).toContain("Karim Adly paid EGP 25,547 online (Card ending 4242).");
    expect(words).toContain("Order total EGP 85,158 Paid EGP 25,547 Still to pay EGP 59,611");
    expect(words).toContain("Open the order");
  });
});
