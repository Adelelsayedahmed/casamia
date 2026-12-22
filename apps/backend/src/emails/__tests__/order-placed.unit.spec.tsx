import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import type { OrderView, OrderViewLine } from "../../lib/order-view";
import { loadTexts } from "../format";
import {
  madeText,
  OrderPlacedEmail,
  type OrderPlacedProps,
  orderPlacedSubject,
} from "../order-placed";

// T043: "Order placed" (contracts/emails.md, contracts/pricing.md example 1, FR-017, FR-027).
const sofa: OrderViewLine = {
  productId: "prod_nile",
  handle: "nile-sofa",
  title: "Nile sofa",
  thumbnail: "http://localhost:9000/static/nile.jpg",
  options: [
    { name: "Size", value: "220 cm" },
    { name: "Fabric", value: "Linen" },
  ],
  customSize: null,
  quantity: 1,
  unitPrice: 68_000,
  lineTotal: 68_000,
  leadTimeWeeks: 6,
  review: null,
};

/** Pricing example 1: the sofa to Alexandria, 69,500 with VAT 8,535. */
const example1: OrderView = {
  number: 1042,
  placedAt: "2026-12-22T10:00:00.000Z",
  locale: "en",
  status: "placed",
  cancelRequest: null,
  lines: [sofa],
  contact: { name: "Mona Hassan", mobile: "+201012345678", email: "mona@example.com" },
  address: {
    governorate: "eg-alx",
    city: "Smouha",
    street: "Fawzy Moaz Street",
    building: "12",
    floor: "4",
    apartment: "8",
    landmark: "Opposite Smouha Club",
  },
  pieces: 68_000,
  coupon: null,
  deliveryFee: 1_500,
  deliveryWaived: false,
  total: 69_500,
  vat: 8_535,
  payment: { method: "cash_on_delivery", paid: false, toPay: 69_500 },
};

const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<OrderPlacedProps> = {}, order: Partial<OrderView> = {}) => ({
  locale: "en" as const,
  governorate: "Alexandria",
  link: LINK,
  ...changes,
  order: { ...example1, ...order },
});
const html = (p: OrderPlacedProps) => render(<OrderPlacedEmail {...p} />);
/** The HTML's text, without its tags and with React's comment markers gone. */
const textOf = async (p: OrderPlacedProps) =>
  (await html(p))
    .replace(/<!--.*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, " ");

describe("Order placed, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(orderPlacedSubject(props())).toBe("Your order 1042 is placed");
  });

  it("thanks the customer and links to the order's page", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    expect(page).toContain(`href="${LINK}"`);
    const text = await textOf(props());
    expect(text).toContain("Thank you, Mona Hassan");
    expect(text).toContain("Your order 1042 is placed, to pay in cash on delivery.");
    expect(text).toContain("View your order");
  });

  it("lists the lines with their photo, options and amount, then the fee, total and VAT", async () => {
    expect(await html(props())).toContain('src="http://localhost:9000/static/nile.jpg"');
    const text = await textOf(props());
    expect(text).toContain("Nile sofa 220 cm, Linen, Quantity 1 EGP 68,000");
    expect(text).toContain("Pieces (1) EGP 68,000");
    expect(text).toContain("Delivery to Alexandria EGP 1,500");
    expect(text).toContain("Total EGP 69,500");
    expect(text).toContain("Includes EGP 8,535 VAT (14%)");
  });

  it("writes Free for a fee of 0", async () => {
    const text = await textOf(props({ governorate: "Giza" }, { deliveryFee: 0, total: 68_000 }));
    expect(text).toContain("Delivery to Giza Free");
  });

  it("shows a custom size's measurements, a mattress's without a height, and a line without a photo", async () => {
    const lines: OrderViewLine[] = [
      {
        ...sofa,
        title: "Sahel outdoor sofa",
        options: [],
        customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
      },
      {
        ...sofa,
        title: "Nile mattress",
        thumbnail: null,
        options: [],
        quantity: 2,
        customSize: { lengthCm: 200, widthCm: 160, heightCm: null },
      },
    ];
    const text = await textOf(props({}, { lines }));
    expect(text).toContain("Custom size 242 × 100 × 85 cm, Quantity 1");
    expect(text).toContain("Custom size 160 × 200 cm, Quantity 2");
    expect(text).toContain("Pieces (3)");
    expect((await html(props({}, { lines }))).match(/<img/g)).toHaveLength(1);
  });

  it("writes the address with its parts, the mobile left to right", async () => {
    const page = await html(props());
    expect(page).toContain('<span dir="ltr">+20 10 1234 5678</span>');
    const text = await textOf(props());
    expect(text).toContain("Fawzy Moaz Street, building 12, floor 4, apartment 8");
    expect(text).toContain("Smouha, Alexandria");
    expect(text).toContain("Opposite Smouha Club");
  });

  it("leaves out the parts left empty", async () => {
    const address = { ...example1.address, floor: null, apartment: null, landmark: null };
    const text = await textOf(props({}, { address }));
    expect(text).toContain("Fawzy Moaz Street, building 12 Smouha, Alexandria");
    expect(text).not.toContain("floor");
    expect(text).not.toContain("Opposite");
  });

  it("says cash on delivery, its note, and what happens next", async () => {
    const text = await textOf(props());
    expect(text).toContain("Cash on delivery");
    expect(text).toContain("In some cases, a payment is needed to proceed with your order.");
    expect(text).toContain(
      "Your Nile sofa is made to order in our workshop, ready in about 6 weeks. Our team may call you about your order and its delivery.",
    );
  });
});

describe("what happens next", () => {
  beforeAll(loadTexts);

  it("names every piece the workshop makes, with the longest lead time", () => {
    const lines = [
      sofa,
      { ...sofa, title: "Siwa bench", leadTimeWeeks: 8 },
      { ...sofa, leadTimeWeeks: 6 },
    ];
    expect(madeText({ locale: "en", order: { ...example1, lines } })).toBe(
      "Your Nile sofa and Siwa bench are made to order in our workshop, ready in about 8 weeks.",
    );
  });

  it("counts one week and less than a week", () => {
    const one = { ...example1, lines: [{ ...sofa, leadTimeWeeks: 1 }] };
    expect(madeText({ locale: "en", order: one })).toContain("ready in about 1 week.");
    const zero = { ...example1, lines: [{ ...sofa, leadTimeWeeks: 0 }] };
    expect(madeText({ locale: "en", order: zero })).toContain("ready in less than a week.");
    expect(madeText({ locale: "ar", order: zero })).toContain("خلال أقل من أسبوع");
  });

  it("says the team prepares the order when every piece was ready", () => {
    const ready = { ...example1, lines: [{ ...sofa, leadTimeWeeks: null }] };
    expect(madeText({ locale: "en", order: ready })).toBe(
      "Our team prepares your order for delivery.",
    );
    expect(madeText({ locale: "ar", order: ready })).toBe("يجهّز فريقنا طلبك للتوصيل.");
  });
});

describe("Order placed, in Arabic", () => {
  beforeAll(loadTexts);
  const arabic = () =>
    props(
      { locale: "ar", governorate: "الإسكندرية", link: LINK.replace("/en/", "/ar/") },
      { lines: [{ ...sofa, title: "كنبة النيل", options: [{ name: "المقاس", value: "220 سم" }] }] },
    );

  it("runs right to left, with Western digits and prices as 68,000 ج.م", async () => {
    expect(orderPlacedSubject(arabic())).toBe("تم تسجيل طلبك رقم 1042");
    const page = await html(arabic());
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const text = await textOf(arabic());
    expect(text).toContain("شكرًا، Mona Hassan");
    expect(text).toContain("كنبة النيل 220 سم، الكمية 1 68,000 ج.م");
    expect(text).toContain("التوصيل إلى الإسكندرية 1,500 ج.م");
    expect(text).toContain("الإجمالي 69,500 ج.م");
    expect(text).toContain("شامل ضريبة القيمة المضافة 8,535 ج.م (14%)");
    expect(text).toContain("Fawzy Moaz Street، عمارة 12، الدور 4، شقة 8");
    expect(text).toContain("الدفع عند الاستلام");
    expect(text).toContain(
      "تُصنع كنبة النيل حسب الطلب في ورشتنا، وتكون جاهزة خلال 6 أسابيع تقريبًا.",
    );
    expect(text).not.toMatch(/[٠-٩]/);
  });

  it("writes Free in Arabic for a fee of 0", async () => {
    const free = { ...arabic(), order: { ...arabic().order, deliveryFee: 0 } };
    expect(await textOf(free)).toContain("مجانًا");
  });
});
