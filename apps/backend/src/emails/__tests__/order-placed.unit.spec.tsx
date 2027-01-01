import { sellerStart } from "@casamia/site-content";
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
import { example1, paidOnline, sofa } from "./example-order";

// T043: "Order placed" (contracts/emails.md, contracts/pricing.md example 1, FR-017, FR-027).
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<OrderPlacedProps> = {}, order: Partial<OrderView> = {}) => ({
  locale: "en" as const,
  governorate: "Alexandria",
  link: LINK,
  shop: "http://localhost:3000",
  seller: sellerStart,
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

  it("shows a coupon code's discount, and the fee an offer waived crossed out, then Free", async () => {
    const order = {
      coupon: { code: "SHOWROOM10", discount: 6_800 },
      deliveryWaived: true,
      total: 61_200,
      vat: 7_516,
    };
    const text = await textOf(props({}, order));
    expect(text).toContain("Pieces (1) EGP 68,000 Code SHOWROOM10 − EGP 6,800");
    expect(text).toContain("Delivery to Alexandria EGP 1,500 Free");
    expect(text).toContain("Total EGP 61,200");
    expect(await html(props({}, order))).toContain("<s>EGP 1,500</s>");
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

// Feature 006, FR-011: its words are in good-to-know.unit.spec.tsx.
describe("what is good to know of the order", () => {
  beforeAll(loadTexts);

  it("ends the email, by the order's pieces and with the seller", async () => {
    const seller = { ...sellerStart, name: { en: "Casamia Furniture", ar: "كازاميا للأثاث" } };
    const text = await textOf(props({ seller }));
    expect(text).toMatch(
      /Our team may call you .* Good to know .*The seller Name Casamia Furniture/,
    );
    expect(text).toContain("Your order is made for you, so it can't be returned");
    expect(await html(props())).toContain('href="http://localhost:3000/en/help/returns"');
    const arabic = await textOf(props({ locale: "ar", seller }));
    expect(arabic).toMatch(/معلومات تهمك .*البائع الاسم كازاميا للأثاث/);
  });
});

// T021 (feature 004, Adel's pick 6, 24 Dec 2026): an order paid online says so, with the amount and
// the way, instead of the cash-on-delivery note.
describe("an order paid online", () => {
  beforeAll(loadTexts);
  const online = (way = paidOnline.payment.payments[0]?.online ?? null) =>
    props(
      {},
      {
        payment: {
          ...paidOnline.payment,
          payments: paidOnline.payment.payments.map((p) => ({ ...p, online: way })),
        },
      },
    );

  it("says it is paid in full online, with the amount and the card's last four digits", async () => {
    const text = await textOf(online());
    expect(text).toContain("Your order 1042 is placed and paid in full.");
    expect(text).toContain("Paid online · EGP 69,500 · Card ending 4242");
    expect(text).not.toContain("Cash on delivery");
    expect(text).not.toContain("In some cases, a payment is needed");
    expect(text).not.toContain("to pay in cash on delivery");
  });

  it("names the way for a payment without a card", async () => {
    const ways = [
      ["wallet", "Mobile wallet"],
      ["apple_pay", "Apple Pay"],
      ["valu", "valU"],
      ["souhoola", "souhoola"],
      ["seven", "seven"],
    ] as const;
    for (const [method, name] of ways) {
      expect(await textOf(online({ method, cardLast4: null }))).toContain(
        `Paid online · EGP 69,500 · ${name}`,
      );
    }
  });

  it("says it in Arabic, right to left", async () => {
    const arabic = { ...online(), locale: "ar" as const, governorate: "الإسكندرية" };
    const text = await textOf(arabic);
    expect(text).toContain("تم تسجيل طلبك رقم 1042، وهو مدفوع بالكامل.");
    expect(text).toContain("مدفوع أونلاين · 69,500 ج.م · بطاقة تنتهي بـ 4242");
    expect(text).not.toContain("الدفع عند الاستلام");
    const wallet = await textOf({
      ...arabic,
      order: {
        ...arabic.order,
        payment: {
          ...arabic.order.payment,
          payments: arabic.order.payment.payments.map((p) => ({
            ...p,
            online: { method: "wallet" as const, cardLast4: null },
          })),
        },
      },
    });
    expect(wallet).toContain("مدفوع أونلاين · 69,500 ج.م · محفظة موبايل");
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

  it("says no weeks when the lead time of one of them isn't known", () => {
    const lines = [sofa, { ...sofa, title: "Siwa bench", leadTimeWeeks: null }];
    const order = { ...example1, lines };
    expect(madeText({ locale: "en", order })).toBe(
      "Your Nile sofa and Siwa bench are made to order in our workshop.",
    );
    expect(madeText({ locale: "ar", order: { ...order, lines: lines.slice(1) } })).toBe(
      "تُصنع Siwa bench حسب الطلب في ورشتنا.",
    );
  });

  it("says the team prepares the order when every piece was ready", () => {
    const ready = { ...example1, lines: [{ ...sofa, madeToOrder: false, leadTimeWeeks: null }] };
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

  it("writes the code and a waived fee in Arabic", async () => {
    const order = { ...arabic().order, coupon: { code: "SHOWROOM10", discount: 6_800 } };
    const text = await textOf({ ...arabic(), order: { ...order, deliveryWaived: true } });
    expect(text).toContain("كود SHOWROOM10 − 6,800 ج.م");
    expect(text).toContain("التوصيل إلى الإسكندرية 1,500 ج.م مجانًا");
  });

  it("writes Free in Arabic for a fee of 0", async () => {
    const free = { ...arabic(), order: { ...arabic().order, deliveryFee: 0 } };
    expect(await textOf(free)).toContain("مجانًا");
  });
});
