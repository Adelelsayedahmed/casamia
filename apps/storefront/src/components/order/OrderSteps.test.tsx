import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { OrderStep } from "@/lib/checkout/schema";
import { renderIn } from "@/test/intl";
import { OrderSteps } from "./OrderSteps";

// Feature 005 T037, FR-011, SC-002: where an order stands, in either language. The backend decides
// the steps (contracts/store-api.md); quality check comes as In production.
const PLACED = "2026-12-22T09:30:00.000Z";
// 00:30 on 3 January in Egypt.
const STARTED = "2027-01-02T22:30:00.000Z";
const making: OrderStep[] = [
  { key: "placed", state: "done", on: PLACED },
  { key: "in_production", state: "now", on: STARTED },
  { key: "ready", state: "next", on: null },
  { key: "delivered", state: "next", on: null },
];
const draw = (steps: OrderStep[], locale: Locale = "en") => {
  renderIn(locale, <OrderSteps steps={steps} />);
  return within(screen.getByRole("list")).getAllByRole("listitem");
};
const texts = (items: HTMLElement[]) => items.map((item) => item.textContent);
/** The ones read out as where it stands. */
const now = (items: HTMLElement[]) =>
  texts(items.filter((item) => item.getAttribute("aria-current") === "step"));

describe("OrderSteps", () => {
  it("names each step with its day in Egypt, where it stands, and what comes next", () => {
    const items = draw(making);
    expect(screen.getByRole("list", { name: "Order status" })).toBeTruthy();
    expect(texts(items)).toEqual([
      "Placed 22 Dec",
      "In production 3 Jan",
      "Ready, not yet",
      "Delivered, not yet",
    ]);
    expect(now(items)).toEqual(["In production 3 Jan"]);
  });

  it("does the same in Arabic", () => {
    const items = draw(making, "ar");
    expect(screen.getByRole("list", { name: "حالة الطلب" })).toBeTruthy();
    expect(texts(items)).toEqual([
      "تم تسجيله 22 ديسمبر",
      "قيد التصنيع 3 يناير",
      "جاهز، لم يتم بعد",
      "تم التوصيل، لم يتم بعد",
    ]);
  });

  it("draws the line in ink up to where the order stands, and grey after it", () => {
    const line = (item: HTMLElement) => /before:bg-(ink|line)/.exec(item.className)?.[1];
    expect(draw(making).map(line)).toEqual(["ink", "line", "line", undefined]);
  });

  it("shows a step passed on a day that isn't known without one", () => {
    const items = draw([
      { key: "placed", state: "done", on: PLACED },
      { key: "in_production", state: "done", on: null },
      { key: "ready", state: "now", on: STARTED },
      { key: "delivered", state: "next", on: null },
    ]);
    expect(texts(items)[1]).toBe("In production");
  });

  it.each([
    ["delivered", "Delivered 3 Jan"],
    ["cancelled", "Cancelled 3 Jan"],
  ] as const)("ends an order that is %s there", (key, last) => {
    const items = draw([
      { key: "placed", state: "done", on: PLACED },
      { key, state: "now", on: STARTED },
    ]);
    expect(texts(items)).toEqual(["Placed 22 Dec", last]);
    expect(now(items)).toEqual([last]);
  });
});
