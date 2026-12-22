import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  NewCancelRequestEmail,
  type NewCancelRequestProps,
  newCancelRequestSubject,
} from "../new-cancel-request";
import { wordsOf } from "./example-order";

// T075, US4, contracts/emails.md "New cancellation request", to the team in English, plain like
// "New order" (Adel's pick, 22 Dec 2026): the number, the customer, the mobile, the reason, the
// total, the checkout's language and a link to the order in the back office.
const LINK = "http://localhost:9000/app/orders/order_1";
const props = (changes: Partial<NewCancelRequestProps> = {}): NewCancelRequestProps => ({
  number: 1042,
  name: "Mona Hassan",
  mobile: "+20 10 1234 5678",
  reason: "سننتقل إلى بيت جديد قبل الموعد المخطط.",
  total: 69_500,
  locale: "ar",
  link: LINK,
  ...changes,
});
const html = (p: NewCancelRequestProps) => render(<NewCancelRequestEmail {...p} />);

describe("New cancellation request", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(newCancelRequestSubject(props())).toBe("Cancellation request for order 1042");
  });

  it("names the customer, the mobile, the reason, the total and the language, with the link", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    // The reason keeps its own direction inside the English email.
    expect(page).toContain('dir="auto"');
    const words = wordsOf(page);
    expect(words).toContain("Cancellation request for order 1042");
    expect(words).toContain("Customer Mona Hassan");
    expect(words).toContain("Mobile +20 10 1234 5678");
    expect(words).toContain("Reason سننتقل إلى بيت جديد قبل الموعد المخطط.");
    expect(words).toContain("Total EGP 69,500, cash on delivery");
    expect(words).toContain("Language Arabic");
    expect(words).toContain("Nothing is cancelled until you accept it on the order.");
    expect(words).toContain("Open in the back office");
  });

  it("says when no reason was given", async () => {
    const words = wordsOf(await html(props({ reason: null, locale: "en" })));
    expect(words).toContain("Reason None given");
    expect(words).toContain("Language English");
  });
});
