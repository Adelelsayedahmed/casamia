import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import type { ReturnView } from "../../lib/order-returns";
import type { OrderViewLine } from "../../lib/order-view";
import { loadTexts } from "../format";
import {
  ReturnRequestEmail,
  type ReturnRequestProps,
  returnRequestSubject,
} from "../return-request";
import { delivered, sofa, wordsOf } from "./example-order";

// Feature 005 T103, US6, contracts/emails.md "Return accepted" and "Return declined", FR-037: the
// team's answer in the checkout's language, with the pieces that come back and how, what the trip costs
// and what the customer gets back; or the team's reason. Amounts are contracts/money.md example 22.
const LINK = "http://localhost:3000/en/orders/order_1/key";
const cushion: OrderViewLine = {
  ...sofa,
  id: "ordli_siwa",
  title: "Siwa cushion",
  thumbnail: null,
  options: [{ name: "Color", value: "Olive" }],
  quantity: 3,
  madeToOrder: false,
  leadTimeWeeks: null,
};
const accepted: ReturnView = {
  id: "casret_1",
  status: "accepted",
  items: [{ lineId: "ordli_siwa", quantity: 2, reason: "changed_mind" }],
  backBy: "collected",
  tripFee: 300,
  offered: 2_100,
  amount: null,
  sentBack: null,
  onItsWay: 0,
  answer: null,
  askedAt: "2027-02-03T10:00:00.000Z",
};
const props = (
  changes: Partial<ReturnView> = {},
  more: Partial<ReturnRequestProps> = {},
): ReturnRequestProps => ({
  locale: "en",
  order: { ...delivered, lines: [sofa, cushion] },
  request: { ...accepted, ...changes },
  link: LINK,
  ...more,
});
const wordsIn = async (p: ReturnRequestProps) =>
  wordsOf(await render(<ReturnRequestEmail {...p} />));

describe("A return accepted, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(returnRequestSubject(props())).toBe("Your return for order 1042 is accepted");
  });

  it("names only the pieces that come back, how many, the trip and what they get back", async () => {
    const words = await wordsIn(props());
    expect(words).toContain("Your return is accepted");
    expect(words).toContain(
      "We will call you to agree on a day to collect these pieces of your order 1042.",
    );
    expect(words).toContain("Siwa cushion Olive, Quantity 2");
    expect(words).not.toContain("Nile sofa");
    expect(words).toContain("The trip to collect them − EGP 300");
    expect(words).toContain("You get back EGP 2,100");
    expect(words).toContain(
      "We send it within 7 days of the pieces being back with us: the way you paid if you paid online, otherwise by bank transfer.",
    );
    expect(words).not.toContain("Our team says");
  });

  it("links to the order", async () => {
    const page = await render(<ReturnRequestEmail {...props()} />);
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
  });

  it("asks for them at the showroom, with no trip to pay", async () => {
    const words = await wordsIn(props({ backBy: "showroom", tripFee: 0, offered: 2_400 }));
    expect(words).toContain("Please bring these pieces of your order 1042 to our showroom.");
    expect(words).not.toContain("The trip");
    expect(words).toContain("You get back EGP 2,400");
  });

  it("promises no money when the trip costs all of it", async () => {
    const words = await wordsIn(props({ offered: 0 }));
    expect(words).toContain("You get back EGP 0");
    expect(words).not.toContain("within 7 days");
  });
});

describe("A return declined", () => {
  beforeAll(loadTexts);

  const declined = { status: "declined" as const, answer: "الوسادة مستعملة، عليها بقع." };

  it("says why, with the reason in its own direction, and no pieces or amounts", async () => {
    expect(returnRequestSubject(props(declined))).toBe("About your return for order 1042");
    const page = await render(<ReturnRequestEmail {...props(declined)} />);
    expect(page).toContain(`<bdi>${declined.answer}</bdi>`);
    const words = wordsOf(page);
    expect(words).toContain("Your return can't go ahead");
    expect(words).toContain(`Our team says: ${declined.answer}`);
    expect(words).toContain("For any question, message us on WhatsApp.");
    expect(words).not.toContain("Siwa cushion");
    expect(words).not.toContain("You get back");
  });
});

describe("A return's answer, in Arabic", () => {
  beforeAll(loadTexts);

  it("runs right to left, with Western digits", async () => {
    const arabic = props({}, { locale: "ar" });
    expect(returnRequestSubject(arabic)).toBe("تم قبول إرجاعك من طلبك رقم 1042");
    const page = await render(<ReturnRequestEmail {...arabic} />);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("سنتصل بك للاتفاق على يوم لاستلام هذه القطع من طلبك رقم 1042.");
    expect(words).toContain("تكلفة استلامها من عندك");
    expect(words).toContain("2,100");
    expect(words).not.toMatch(/[٠-٩]/);
    expect(returnRequestSubject(props({ status: "declined" }, { locale: "ar" }))).toBe(
      "بخصوص طلب الإرجاع من طلبك رقم 1042",
    );
  });
});
