import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  RefundUnexpectedEmail,
  type RefundUnexpectedProps,
  refundUnexpectedSubject,
} from "../refund-unexpected";
import { wordsOf } from "./example-order";

// US4, contracts/emails.md "Check a refund", to the team in English, plain like "Money to refund":
// Paymob sent money back that the order was not waiting for, so the team checks it went back once.
const LINK = "http://localhost:9000/app/orders/order_1";
const props: RefundUnexpectedProps = {
  number: 1043,
  name: "Mona Hassan",
  amount: 5_000,
  paymobRefundId: "192036465",
  link: LINK,
};

describe("Check a refund", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(refundUnexpectedSubject(props)).toBe("Check a refund: order 1043");
  });

  it("says what went back, what to check, and links the order", async () => {
    const page = await render(<RefundUnexpectedEmail {...props} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain(
      "Paymob sent EGP 5,000 back to Mona Hassan, and the order was not waiting for it.",
    );
    expect(words).toContain("check before you refund anything more.");
    expect(words).toContain("Sent back EGP 5,000");
    expect(words).toContain("Paymob refund 192036465");
    expect(words).toContain("Open the order");
  });
});
