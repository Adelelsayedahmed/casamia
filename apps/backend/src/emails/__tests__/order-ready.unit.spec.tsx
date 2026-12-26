import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import { OrderReadyEmail, type OrderReadyProps, orderReadySubject } from "../order-ready";
import { example1, sofa, wordsOf } from "./example-order";

// Feature 005 T034, US1, contracts/emails.md "Ready": every piece of the order, and that we call to
// agree on a day, or the day itself when it is already set, so that one email says both (FR-012).
const LINK = "http://localhost:3000/en/orders/order_1/key";
const cushion = {
  ...sofa,
  productId: "prod_siwa",
  title: "Siwa cushion",
  thumbnail: null,
  options: [{ name: "Color", value: "Olive" }],
  quantity: 2,
  madeToOrder: false,
  leadTimeWeeks: null,
};
const props = (changes: Partial<OrderReadyProps> = {}): OrderReadyProps => ({
  locale: "en",
  order: { ...example1, lines: [sofa, cushion], together: { weeks: 6 } },
  link: LINK,
  ...changes,
});
const html = (p: OrderReadyProps) => render(<OrderReadyEmail {...p} />);

describe("Ready, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(orderReadySubject(props())).toBe("Your order 1042 is ready");
  });

  it("says we call to agree on a day, with every piece and the link to the order", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain("Your order is ready, Mona");
    expect(words).toContain(
      "Your order 1042 is ready to leave our workshop. We will call you to agree on a delivery day.",
    );
    expect(words).toContain("Nile sofa 220 cm, Linen");
    expect(words).toContain("Siwa cushion Olive, Quantity 2");
    expect(words).toContain("View your order");
    expect(page).toContain(`href="${LINK}"`);
  });
});

describe("Ready, with the delivery day already set", () => {
  beforeAll(loadTexts);

  const delivery = { day: "2027-01-06", from: "10:00", to: "14:00", courier: null };

  it.each([
    [
      "en",
      "Your order 1042 is ready to leave our workshop. It comes on: Wednesday 6 January Between 10 am and 2 pm",
      "call you",
    ],
    ["ar", "ويصلك يوم: الأربعاء 6 يناير بين 10 صباحًا و2 مساءً", "سنتصل بك"],
  ] as const)(
    "says the day and hours, and not that we will call (%s)",
    async (locale, said, call) => {
      const order = { ...props().order, delivery };
      const words = wordsOf(await html(props({ locale, order })));
      expect(words).toContain(said);
      expect(words).not.toContain(call);
    },
  );
});

describe("Ready, in Arabic", () => {
  beforeAll(loadTexts);

  it("runs right to left, in Arabic, with Western digits", async () => {
    const arabic = props({ locale: "ar", link: "http://localhost:3000/ar/orders/order_1/key" });
    expect(orderReadySubject(arabic)).toBe("طلبك رقم 1042 جاهز");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("طلبك جاهز، Mona");
    expect(words).toContain("سنتصل بك للاتفاق على يوم التوصيل.");
    expect(words).toContain("الكمية 2");
    expect(words).not.toMatch(/[٠-٩]/);
  });
});
