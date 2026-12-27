import { beforeAll, describe, expect, it } from "@jest/globals";
import { render } from "@react-email/render";
import { loadTexts } from "../format";
import {
  OrderDeliveredEmail,
  type OrderDeliveredProps,
  orderDeliveredSubject,
} from "../order-delivered";
import { delivered, sofa, wordsOf } from "./example-order";

// T066, US3, contracts/emails.md "Order delivered", Adel's pick A (22 Dec 2026): the thanks, the
// day, "Write a review" for each piece with its photo, "View your order" and WhatsApp for returns.
// Each "Write a review" opens the order's page with that piece's form open (Adel's pick A,
// 24 Dec 2026). "Paid in full" once nothing is left to pay (feature 004 T046, Adel's pick A, 25 Dec
// 2026).
const LINK = "http://localhost:3000/en/orders/order_1/key";
const props = (changes: Partial<OrderDeliveredProps> = {}): OrderDeliveredProps => ({
  locale: "en",
  order: delivered,
  link: LINK,
  ...changes,
});
const html = (p: OrderDeliveredProps) => render(<OrderDeliveredEmail {...p} />);

describe("Order delivered, in English", () => {
  beforeAll(loadTexts);

  it("has the order's number in its subject", () => {
    expect(orderDeliveredSubject(props())).toBe("Your order 1042 is delivered");
  });

  it("thanks the customer by first name, with the day it was delivered in Egypt", async () => {
    const page = await html(props());
    expect(page).toMatch(/<html lang="en" dir="ltr"/);
    const words = wordsOf(page);
    expect(words).toContain("Enjoy your new pieces, Mona");
    expect(words).toContain(
      "Your order 1042 was delivered on 2 February. Thank you for choosing Casamia.",
    );
  });

  it("asks for a review of each piece, each with its photo and a link to its form on the order's page", async () => {
    const bench = {
      ...sofa,
      productId: "prod_siwa",
      title: "Siwa bench",
      thumbnail: null,
      options: [{ name: "Size", value: "160 cm" }],
    };
    const page = await html(props({ order: { ...delivered, lines: [sofa, bench] } }));
    const words = wordsOf(page);
    expect(words).toContain("Tell others what you think");
    expect(words).toContain("A few words about each piece help others choose.");
    expect(words).toContain("Nile sofa 220 cm, Linen Write a review");
    expect(words).toContain("Siwa bench 160 cm Write a review");
    expect(page).toContain('src="http://localhost:9000/static/nile.jpg"');
    expect(page.match(/>Write a review</g)).toHaveLength(2);
    // Each review opens its piece's form; "View your order" the page.
    expect(page).toContain(`href="${LINK}?review=prod_nile"`);
    expect(page).toContain(`href="${LINK}?review=prod_siwa"`);
    expect(page.match(new RegExp(`href="${LINK}"`, "g"))).toHaveLength(1);
    expect(words).toContain("View your order");
  });

  it("says it is paid in full once nothing is left to pay, and not before", async () => {
    const paid = { ...delivered.payment, paid: delivered.total, stillToPay: 0 };
    const words = wordsOf(await html(props({ order: { ...delivered, payment: paid } })));
    expect(words).toContain("Thank you for choosing Casamia. Paid in full · EGP 69,500");
    const owing = { ...delivered.payment, paid: 0, stillToPay: delivered.total };
    expect(wordsOf(await html(props({ order: { ...delivered, payment: owing } })))).not.toContain(
      "Paid in full",
    );
  });

  it("points to WhatsApp for a return, and ends with the footer", async () => {
    const words = wordsOf(await html(props()));
    expect(words).toContain(
      "To return a piece, press “Ask to return” on your order's page. For anything else about your pieces, message us on WhatsApp.",
    );
    expect(words).toContain(
      "Questions? Message us on WhatsApp. Casamia, furniture made in our own workshop.",
    );
  });
});

describe("Order delivered, in Arabic", () => {
  beforeAll(loadTexts);
  const arabic = props({ locale: "ar", link: "http://localhost:3000/ar/orders/order_1/key" });

  it("runs right to left, in Arabic, with Western digits", async () => {
    expect(orderDeliveredSubject(arabic)).toBe("تم توصيل طلبك رقم 1042");
    const page = await html(arabic);
    expect(page).toMatch(/<html lang="ar" dir="rtl"/);
    const words = wordsOf(page);
    expect(words).toContain("نتمنى لك الاستمتاع بقطعك الجديدة، Mona");
    expect(words).toContain("تم توصيل طلبك رقم 1042 في 2 فبراير. شكرًا لاختيارك كازاميا.");
    expect(words).toContain("شارك رأيك");
    expect(words).toContain("اكتب تقييمًا");
    expect(words).toContain("عرض طلبك");
    expect(words).toContain(
      "لإرجاع قطعة، اضغط «طلب إرجاع» في صفحة طلبك. لأي شيء آخر يخص قطعك، راسلنا على واتساب.",
    );
    expect(words).not.toMatch(/[٠-٩]/);
  });

  it("says it is paid in full in Arabic", async () => {
    const paid = { ...delivered.payment, paid: delivered.total, stillToPay: 0 };
    const words = wordsOf(await html({ ...arabic, order: { ...delivered, payment: paid } }));
    expect(words).toContain("مدفوع بالكامل · 69,500 ج.م");
  });
});
