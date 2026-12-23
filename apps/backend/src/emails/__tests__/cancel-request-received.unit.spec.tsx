import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import {
  CancelRequestReceivedEmail,
  type CancelRequestReceivedProps,
  cancelRequestReceivedSubject,
} from "../cancel-request-received";
import { loadTexts } from "../format";
import { wordsOf } from "./example-order";

// T075, US4, contracts/emails.md "Cancellation request received", Adel's pick A (22 Dec 2026): a
// short letter that the team will reply, the reason the customer gave, and "View your order".
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<CancelRequestReceivedProps> = {}): CancelRequestReceivedProps => ({
  locale: "en",
  number: 1042,
  reason: "We're moving house sooner than planned.",
  link: LINK,
  ...changes,
});
const html = (p: CancelRequestReceivedProps) => render(<CancelRequestReceivedEmail {...p} />);
// The reason keeps its own direction inside the sentence (U+2068 first strong isolate … U+2069).
const isolated = (text: string) => `\u2068${text}\u2069`;

describe("Cancellation request received", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject, in both languages", () => {
    expect(cancelRequestReceivedSubject(props())).toBe(
      "We've received your request to cancel order 1042",
    );
    expect(cancelRequestReceivedSubject(props({ locale: "ar" }))).toBe(
      "استلمنا طلب إلغاء طلبك رقم 1042",
    );
  });

  it("says the team will reply, quotes the reason, and links to the order's page", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const words = wordsOf(page);
    expect(words).toContain("We've received your request");
    expect(words).toContain(
      "You asked to cancel your order 1042. Our team will look at it and reply by email. Until then, your order goes on.",
    );
    expect(words).toContain(`Your reason: ${isolated("We're moving house sooner than planned.")}`);
    expect(words).toContain("View your order");
  });

  it("leaves the reason out when none was given", async () => {
    expect(wordsOf(await html(props({ reason: null })))).not.toContain("Your reason");
  });

  it("runs right to left in Arabic, the reason as it was written", async () => {
    const page = await html(props({ locale: "ar", reason: "سننتقل إلى بيت جديد." }));
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("استلمنا طلبك");
    expect(words).toContain(
      "طلبت إلغاء طلبك رقم 1042. سيراجعه فريقنا ويرد عليك بالبريد الإلكتروني، وحتى ذلك الحين يستمر طلبك.",
    );
    expect(words).toContain(`السبب: ${isolated("سننتقل إلى بيت جديد.")}`);
    expect(words).toContain("عرض طلبك");
  });

  it("keeps a reason written in the other language in its own direction", async () => {
    const arabic = wordsOf(await html(props({ locale: "ar", reason: "Moving house." })));
    expect(arabic).toContain(`السبب: ${isolated("Moving house.")}`);
    const english = wordsOf(await html(props({ reason: "سننتقل." })));
    expect(english).toContain(`Your reason: ${isolated("سننتقل.")}`);
  });
});
