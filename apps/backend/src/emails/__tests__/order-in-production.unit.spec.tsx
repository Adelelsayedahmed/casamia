import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  OrderInProductionEmail,
  type OrderInProductionProps,
  orderInProductionSubject,
} from "../order-in-production";
import { example1, sofa, wordsOf } from "./example-order";

// Feature 005 T034, US1, contracts/emails.md "In production": the pieces being made, that everything
// arrives together when some were ready, and that we write again once the order is ready. No date
// and nothing of the team's own (FR-012).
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
const props = (changes: Partial<OrderInProductionProps> = {}): OrderInProductionProps => ({
  locale: "en",
  order: example1,
  link: LINK,
  ...changes,
});
const html = (p: OrderInProductionProps) => render(<OrderInProductionEmail {...p} />);

describe("In production, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(orderInProductionSubject(props())).toBe("We are making your order 1042");
  });

  it("says the workshop has started, shows the piece, and links to the order", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain("Your pieces are being made, Mona");
    expect(words).toContain(
      "Our workshop has started on your order 1042. We will write to you when it is ready, then call you to agree on a delivery day.",
    );
    expect(words).toContain("Nile sofa 220 cm, Linen");
    expect(page).toContain('src="http://localhost:9000/static/nile.jpg"');
    expect(words).toContain("View your order");
    expect(page).toContain(`href="${LINK}"`);
    expect(words).not.toContain("arrive together");
  });

  it("shows only what is being made, and that the ready pieces wait for it", async () => {
    const words = wordsOf(
      await html(props({ order: { ...example1, lines: [sofa, cushion], together: { weeks: 6 } } })),
    );
    expect(words).toContain("Your pieces arrive together, once the last one is made.");
    expect(words).toContain("Nile sofa");
    expect(words).not.toContain("Siwa cushion");
  });

  it("does not promise a call when the delivery day is already set", async () => {
    const delivery = { day: "2027-01-06", from: null, to: null, courier: null };
    const words = wordsOf(await html(props({ order: { ...example1, delivery } })));
    expect(words).toContain(
      "Our workshop has started on your order 1042. We will write to you when it is ready.",
    );
    expect(words).not.toContain("call you");
  });

  it("shows a custom size and how many when more than one", async () => {
    const custom = {
      ...sofa,
      customSize: { lengthCm: 260, widthCm: 95, heightCm: 80 },
      quantity: 2,
    };
    const words = wordsOf(await html(props({ order: { ...example1, lines: [custom] } })));
    expect(words).toMatch(/Nile sofa 220 cm, Linen, Custom size 260 × 95 × 80 cm, Quantity 2/);
  });
});

describe("In production, in Arabic", () => {
  beforeAll(loadTexts);

  it("runs right to left, in Arabic, with Western digits", async () => {
    const arabic = props({
      locale: "ar",
      link: "http://localhost:3000/ar/orders/order_1/key",
      order: { ...example1, lines: [sofa, cushion], together: { weeks: 6 } },
    });
    expect(orderInProductionSubject(arabic)).toBe("بدأنا تصنيع طلبك رقم 1042");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("قطعك قيد التصنيع، Mona");
    expect(words).toContain("بدأت ورشتنا العمل على طلبك رقم 1042.");
    expect(words).toContain("تصل قطعك معًا، بعد الانتهاء من آخر قطعة.");
    expect(words).not.toMatch(/[٠-٩]/);
  });
});
