import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { testOrder } from "@/test/order";
import { OrderView } from "./OrderView";

// T071 (feature 004, US5; Adel's pick 5 A, 25 Dec 2026): a payment the team asked for shows under
// the order's status with "Pay now", and goes once it is paid or its link ended.
const asked = { id: "preq_1", key: "k_1", amount: 25_547, until: "2027-01-01" };
const draw = (locale: "en" | "ar", request: typeof asked | null) =>
  renderIn(
    locale,
    <OrderView
      order={testOrder({ payment: { ...testOrder().payment, request } })}
      placed={false}
      governorate="Alexandria"
      whatsApp=""
      askPath="/ask"
      reviewPath="/reviews"
      returnPath="/return"
    />,
  );

describe("a payment the team asked for, on the order's page", () => {
  it.each([
    [
      "en",
      "A payment to make",
      "Please pay EGP 25,547 so we can start your order.Until 1 January 2027Pay now",
      "Pay now",
    ],
    [
      "ar",
      "دفعة مطلوبة",
      "برجاء دفع 25,547 ج.م حتى نبدأ تنفيذ طلبك.حتى 1 يناير 2027ادفع الآن",
      "ادفع الآن",
    ],
  ] as const)("says how much, why and until when (%s)", (locale, label, text, payNow) => {
    draw(locale, asked);
    expect(screen.getByRole("region", { name: label }).textContent).toBe(text);
    expect(screen.getByRole("link", { name: payNow }).getAttribute("href")).toBe(
      `/${locale}/pay/preq_1/k_1`,
    );
  });

  it("is gone when none waits", () => {
    draw("en", null);
    expect(screen.queryByRole("region", { name: "A payment to make" })).toBeNull();
  });
});
