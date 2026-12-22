import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { messages, renderIn } from "@/test/intl";
import { testOrder } from "@/test/order";
import { OrderView } from "./OrderView";

// T047, FR-017, FR-025: the order's page; just placed, with the thank-you and what happens next.
const text = (element: Element) => element.textContent.replace(/[\u2066\u2069]/g, "");
const rows = () =>
  [...document.querySelectorAll("dl > div")].map((row) =>
    [...row.children].map((cell) => cell.textContent),
  );
const chair = {
  ...(testOrder().lines[0] as ReturnType<typeof testOrder>["lines"][number]),
  productId: "prod_chair",
  title: "Atlas chair",
  leadTimeWeeks: 8,
};

describe("OrderView", () => {
  it("thanks the shopper just after placing, and says what happens next", () => {
    renderIn("en", <OrderView order={testOrder()} placed governorate="Alexandria" />);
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
    renderIn("en", <OrderView order={testOrder()} placed={false} governorate="Alexandria" />);
    expect(screen.queryByText(/Thank you/)).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Order 1042Placed");
    expect(screen.getByText("Placed on 22 December 2026")).toBeTruthy();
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

  it("leaves out the address's empty parts, and names every piece made to order", () => {
    const order = testOrder({
      address: { ...testOrder().address, floor: null, apartment: null, landmark: null },
      lines: [...testOrder().lines, chair],
    });
    renderIn("en", <OrderView order={order} placed governorate="Alexandria" />);
    expect(screen.getByText("Fawzy Moaz Street, building 12")).toBeTruthy();
    expect(screen.queryByText("Opposite Smouha Club")).toBeNull();
    expect(
      screen.getByText(
        "Your Nile sofa and Atlas chair are made to order in our workshop, ready in about 8 weeks.",
      ),
    ).toBeTruthy();
  });

  it("says the team prepares an order of ready pieces", () => {
    const order = testOrder({ lines: [{ ...chair, leadTimeWeeks: null }] });
    renderIn("en", <OrderView order={order} placed governorate="Alexandria" />);
    expect(screen.getByText("Our team prepares your order for delivery.")).toBeTruthy();
  });

  it("is in Arabic on an Arabic page", () => {
    const m = messages.ar.order;
    renderIn("ar", <OrderView order={testOrder()} placed governorate="الإسكندرية" />);
    expect(
      screen.getByText("تم تسجيل طلبك رقم 1042. أرسلنا التفاصيل إلى mona@example.com."),
    ).toBeTruthy();
    expect(
      screen.getByText("شارع Fawzy Moaz Street، عمارة 12، الدور 4، شقة 8".replace("شارع ", "")),
    ).toBeTruthy();
    expect(screen.getByText("Smouha، الإسكندرية")).toBeTruthy();
    expect(screen.getByText("تاريخ الطلب 22 ديسمبر 2026")).toBeTruthy();
    expect(screen.getByText("المتبقي للدفع عند الاستلام: 69,500 ج.م")).toBeTruthy();
    expect(screen.getByText(m.keep)).toBeTruthy();
  });
});
