import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { messages, renderIn } from "@/test/intl";
import { deliveredOrder, paidOnlineOrder, testOrder } from "@/test/order";
import { OrderView } from "./OrderView";

// T047, FR-017, FR-025: the order's page; just placed, with the thank-you and what happens next.
// T076, FR-024: its status line and notes (OrderStatus.test.tsx), what is left to pay, and "Ask to
// cancel" while it can be asked (docs/homepage-design.md "Following an order", B and B).
// T142, FR-041: "Write a review" under each piece of a delivered order ("Newsletter and reviews",
// question 5 A).
// T035 (feature 004, FR-016): an order paid online says so, with the way and the day it was paid,
// and its thank-you says it is paid in full ("Paying online", question 5 A).
const text = (element: Element) => element.textContent.replace(/[\u2066\u2069]/g, "");
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const ASK = "/api/orders/order_01/Zm9v_YmFy/cancel-request";
const REVIEW = "/api/orders/order_01/Zm9v_YmFy/reviews";
const RETURN = "/orders/order_01/Zm9v_YmFy/return";
const draw = (
  locale: "en" | "ar",
  order: ReturnType<typeof testOrder>,
  placed: boolean,
  governorate: string,
  reviewing?: string,
) =>
  renderIn(
    locale,
    <OrderView
      order={order}
      placed={placed}
      governorate={governorate}
      whatsApp="201120324907"
      askPath={ASK}
      reviewPath={REVIEW}
      returnPath={RETURN}
      reviewing={reviewing}
    />,
  );
const paragraphs = () => [...document.querySelectorAll("p")].map((p) => p.textContent);
const askLink = () => screen.queryByRole("button", { name: "Ask to cancel this order" });
const cash = {
  way: "cash_on_delivery" as const,
  online: null,
  amount: 69_500,
  paidOn: "2027-02-01T22:30:00.000Z",
  removed: false,
};
const codPaid = {
  ...testOrder().payment,
  method: "cash_on_delivery" as const,
  payments: [cash],
  paid: 69_500,
  stillToPay: 0,
  request: null,
};
const chair = {
  ...(testOrder().lines[0] as ReturnType<typeof testOrder>["lines"][number]),
  productId: "prod_chair",
  title: "Atlas chair",
  leadTimeWeeks: 8,
};

describe("OrderView", () => {
  it("thanks the shopper just after placing, and says what happens next", () => {
    draw("en", testOrder(), true, "Alexandria");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Thank you, Mona.");
    expect(
      screen.getByText("Your order 1042 is placed. We've emailed the details to mona@example.com."),
    ).toBeTruthy();
    expect(screen.getByRole("heading", { name: "What happens next" })).toBeTruthy();
    expect(screen.getAllByRole("listitem").slice(0, 3).map(text)).toEqual([
      "Your Nile sofa is made to order in our workshop, ready in about 6 weeks.",
      "Our team may call you on +20 10 1234 5678 about your order and its delivery. You pay in cash when it arrives.",
      "This page shows your order at any time. Keep its link; it's also in your email.",
    ]);
    expect(screen.getByRole("heading", { level: 2, name: /Order 1042/ })).toBeTruthy();
  });

  it("shows the order, its address, contact and payment, and its amounts", () => {
    draw("en", testOrder(), false, "Alexandria");
    expect(screen.queryByText(/Thank you/)).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Order 1042");
    expect(
      within(screen.getByRole("list", { name: "Order status" })).getAllByRole("listitem")[0]
        ?.textContent,
    ).toBe("Placed 22 Dec");
    for (const line of [
      "Fawzy Moaz Street, building 12, floor 4, apartment 8",
      "Smouha, Alexandria",
      "Opposite Smouha Club",
      "Mona Hassan",
      "mona@example.com",
      "Cash on delivery",
      "To pay on delivery: EGP 69,500",
    ]) {
      expect(screen.getByText(line)).toBeTruthy();
    }
    expect([...document.querySelectorAll("p")].map(text)).toContain("+20 10 1234 5678");
    expect(rows()).toEqual([
      ["Pieces (1)", "EGP 68,000"],
      ["Delivery", "EGP 1,500"],
      ["Total", "EGP 69,500"],
    ]);
    expect(screen.getByText("Includes EGP 8,535 VAT (14%)")).toBeTruthy();
  });

  it.each([
    ["en", ["Code SHOWROOM10", "− EGP 6,800"], ["Delivery", "EGP 1,500 Free"], "Alexandria"],
    ["ar", ["كود SHOWROOM10", "− 6,800 ج.م"], ["التوصيل", "1,500 ج.م مجانًا"], "الإسكندرية"],
  ] as const)(
    "keeps the code and its amount, and the fee an offer waived (%s)",
    (locale, code, delivery, governorate) => {
      const order = testOrder({
        coupon: { code: "SHOWROOM10", discount: 6_800 },
        deliveryWaived: true,
        total: 61_200,
      });
      draw(locale, order, false, governorate);
      expect(rows()[1]).toEqual(code);
      expect(rows()[2]).toEqual(delivery);
      // Only checkout has the code field.
      expect(screen.queryByRole("textbox")).toBeNull();
    },
  );

  it("leaves out the address's empty parts, and names every piece made to order", () => {
    const order = testOrder({
      address: { ...testOrder().address, floor: null, apartment: null, landmark: null },
      lines: [...testOrder().lines, chair],
    });
    draw("en", order, true, "Alexandria");
    expect(screen.getByText("Fawzy Moaz Street, building 12")).toBeTruthy();
    expect(screen.queryByText("Opposite Smouha Club")).toBeNull();
    expect(
      screen.getByText(
        "Your Nile sofa and Atlas chair are made to order in our workshop, ready in about 8 weeks.",
      ),
    ).toBeTruthy();
  });

  it.each([
    ["en", "Your Nile sofa and Atlas chair are made to order in our workshop."],
    ["ar", "تُصنع Nile sofa وAtlas chair حسب الطلب في ورشتنا."],
  ] as const)("says no weeks when nobody knows how long one of them takes (%s)", (locale, said) => {
    const lines = [...testOrder().lines, { ...chair, leadTimeWeeks: null }];
    draw(locale, testOrder({ lines }), true, "Alexandria");
    expect(screen.getByText(said)).toBeTruthy();
  });

  it("says the team prepares an order of ready pieces", () => {
    const order = testOrder({ lines: [{ ...chair, madeToOrder: false, leadTimeWeeks: null }] });
    draw("en", order, true, "Alexandria");
    expect(screen.getByText("Our team prepares your order for delivery.")).toBeTruthy();
  });

  it.each([
    ["en", "Your pieces arrive together, once the last one is made.", "Ready to ship"],
    ["ar", "تصل قطعك معًا، بعد الانتهاء من آخر قطعة.", "جاهز للشحن"],
  ] as const)(
    "says that ready pieces and pieces being made arrive together, until it is over (%s)",
    (locale, said, ready) => {
      const lines = [...testOrder().lines, { ...chair, madeToOrder: false, leadTimeWeeks: null }];
      const { unmount } = draw(
        locale,
        testOrder({ lines, together: { weeks: 6 } }),
        false,
        "Alexandria",
      );
      expect(screen.getByText(said)).toBeTruthy();
      expect(screen.getByText(ready)).toBeTruthy();
      unmount();
      // Once the last one is made, only that they come together.
      const { placedAt } = testOrder();
      const made = draw(
        locale,
        testOrder({
          lines,
          together: { weeks: 6 },
          steps: [
            { key: "placed", state: "done", on: placedAt },
            { key: "in_production", state: "done", on: placedAt },
            { key: "ready", state: "now", on: placedAt },
            { key: "delivered", state: "next", on: null },
          ],
        }),
        false,
        "Alexandria",
      );
      expect(screen.getByText(messages[locale].checkout.togetherReady)).toBeTruthy();
      expect(screen.queryByText(said)).toBeNull();
      made.unmount();
      draw(locale, testOrder({ lines, together: null }), false, "Alexandria");
      expect(screen.queryByText(said)).toBeNull();
    },
  );

  it("is in Arabic on an Arabic page", () => {
    const m = messages.ar.order;
    draw("ar", testOrder(), true, "الإسكندرية");
    expect(
      screen.getByText("تم تسجيل طلبك رقم 1042. أرسلنا التفاصيل إلى mona@example.com."),
    ).toBeTruthy();
    expect(
      screen.getByText("شارع Fawzy Moaz Street، عمارة 12، الدور 4، شقة 8".replace("شارع ", "")),
    ).toBeTruthy();
    expect(screen.getByText("Smouha، الإسكندرية")).toBeTruthy();
    expect(screen.getByRole("list", { name: "حالة الطلب" })).toBeTruthy();
    expect(screen.getByText("المتبقي للدفع عند الاستلام: 69,500 ج.م")).toBeTruthy();
    expect(screen.getByText(m.keep)).toBeTruthy();
  });

  it("offers to ask to cancel while placed, and again after a declined request", () => {
    let view = draw("en", testOrder(), false, "Alexandria");
    expect(askLink()).toBeTruthy();
    view.unmount();
    view = draw(
      "en",
      testOrder({ cancelRequest: { status: "declined", at: "2026-12-24T10:00:00.000Z" } }),
      false,
      "Alexandria",
    );
    expect(askLink()).toBeTruthy();
    view.unmount();
    draw(
      "en",
      testOrder({ cancelRequest: { status: "waiting", at: "2026-12-23T08:00:00.000Z" } }),
      false,
      "Alexandria",
    );
    expect(askLink()).toBeNull();
  });

  it("says a delivered order is paid, and a cancelled one has nothing to pay; neither offers to cancel", () => {
    let view = draw(
      "en",
      testOrder({
        status: "delivered",
        statusAt: "2027-02-01T22:30:00.000Z",
        payment: { ...codPaid, payments: [{ ...cash, removed: false }] },
      }),
      false,
      "Alexandria",
    );
    expect(paragraphs()).toContain("Paid EGP 69,500");
    expect(screen.queryByText(/To pay on delivery/)).toBeNull();
    expect(askLink()).toBeNull();
    view.unmount();
    view = draw(
      "en",
      testOrder({
        status: "cancelled",
        statusAt: "2026-12-24T10:00:00.000Z",
        payment: {
          ...testOrder().payment,
          method: "cash_on_delivery",
          payments: [],
          paid: 0,
          stillToPay: 0,
          request: null,
        },
      }),
      false,
      "Alexandria",
    );
    expect(screen.getByText("Nothing to pay")).toBeTruthy();
    expect(askLink()).toBeNull();
    view.unmount();
    // Paid before delivery (the cash taken early): paid, and still open to a request.
    draw("ar", testOrder({ payment: codPaid }), false, "الإسكندرية");
    expect(paragraphs()).toContain("تم الدفع 69,500 ج.م");
    expect(screen.getByRole("button", { name: "طلب إلغاء هذا الطلب" })).toBeTruthy();
  });

  describe("paid online (feature 004)", () => {
    it.each([
      [
        "en",
        "Alexandria",
        "Our team may call you on +20 10 1234 5678 about your order and its delivery. Your order is paid in full.",
        ["Paid online", "Card ending 4242 EGP 69,500", "24 Dec 2026", "Paid EGP 69,500"],
      ],
      [
        "ar",
        "الإسكندرية",
        "قد يتصل بك فريقنا على +20 10 1234 5678 بخصوص طلبك وتوصيله. طلبك مدفوع بالكامل.",
        [
          "مدفوع أونلاين",
          "بطاقة تنتهي بـ 4242 69,500 ج.م",
          "24 ديسمبر 2026",
          "تم الدفع 69,500 ج.م",
        ],
      ],
    ] as const)(
      "says it is paid in full, and how and when it was paid (%s)",
      (locale, governorate, call, lines) => {
        draw(locale, paidOnlineOrder(), true, governorate);
        expect(screen.getAllByRole("listitem").map(text)).toContain(call);
        for (const line of lines) expect(paragraphs()).toContain(line);
        expect(
          screen.queryByText(/Cash on delivery|To pay on delivery|الدفع عند الاستلام/),
        ).toBeNull();
      },
    );
  });

  describe("reviews (FR-041)", () => {
    const delivered = (reviews: ("can_write" | "written")[]) =>
      testOrder({
        status: "delivered",
        statusAt: "2027-02-01T22:30:00.000Z",
        payment: codPaid,
        lines: reviews.map((review, index) => ({
          ...(index === 0 ? (testOrder().lines[0] as typeof chair) : chair),
          review,
        })),
      });
    const writeLinks = () => screen.queryAllByRole("button", { name: "Write a review" });

    it("offers a review of each piece of a delivered order, and says Reviewed for one written", () => {
      draw("en", delivered(["can_write", "written"]), false, "Alexandria");
      const links = writeLinks();
      expect(links).toHaveLength(1);
      // Under its own piece, in "Your order".
      expect(links[0]?.closest("li")?.textContent).toContain("Nile sofa");
      expect(screen.getByText("Reviewed").closest("li")?.textContent).toContain("Atlas chair");
    });

    it("offers none on an order not delivered", () => {
      draw("en", testOrder(), false, "Alexandria");
      expect(writeLinks()).toEqual([]);
      expect(screen.queryByText("Reviewed")).toBeNull();
    });

    it("fills the name to show from the order's contact", async () => {
      draw("ar", delivered(["can_write"]), false, "الإسكندرية");
      await userEvent.click(screen.getByRole("button", { name: "اكتب تقييمًا" }));
      expect(screen.getByRole<HTMLInputElement>("textbox", { name: "الاسم الظاهر" }).value).toBe(
        "Mona H.",
      );
    });

    it("opens the piece's review from the email's link, once for a piece in two sizes", async () => {
      const order = delivered(["can_write", "can_write", "can_write"]);
      order.lines[2] = { ...(order.lines[1] as typeof chair), options: [] };
      draw("en", order, false, "Alexandria", "prod_chair");
      await act(() => Promise.resolve());
      expect(screen.getAllByRole("dialog")).toHaveLength(1);
      expect(screen.getByRole("dialog", { name: "Review the Atlas chair" })).toBeTruthy();
    });

    it("opens nothing for a piece already reviewed or not in the order", async () => {
      draw("en", delivered(["can_write", "written"]), false, "Alexandria", "prod_chair");
      await act(() => Promise.resolve());
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });

  // T104 (feature 005, FR-034, FR-037).
  it("offers to return a delivered order's pieces, and shows the returns asked for", () => {
    const { unmount } = draw("en", deliveredOrder(), false, "Alexandria");
    expect(screen.getByRole("link", { name: "Ask to return" }).getAttribute("href")).toBe(
      `/en${RETURN}`,
    );
    expect(screen.queryByRole("heading", { level: 2, name: "Returns" })).toBeNull();
    unmount();
    const { offer } = deliveredOrder().returns;
    const request = {
      ...{ id: "rret_1", status: "sent" as const, backBy: "showroom" as const, answer: null },
      items: [{ lineId: "ordli_cushion", quantity: 4, reason: "changed_mind" as const }],
      ...{ tripFee: 0, offered: 4_800, amount: null, sentBack: null, onItsWay: 0 },
      askedAt: "2027-01-07T09:00:00.000Z",
    };
    draw("en", deliveredOrder({ returns: { offer, requests: [request] } }), false, "Alexandria");
    const returns = screen.getByRole("heading", { level: 2, name: "Returns" }).parentElement;
    expect(returns?.textContent).toContain("Siwa cushion × 4 · I changed my mind");
  });
});
