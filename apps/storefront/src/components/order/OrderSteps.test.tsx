import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { OrderDelivery, OrderStep } from "@/lib/checkout/schema";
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
const draw = (steps: OrderStep[], locale: Locale = "en", delivery: OrderDelivery | null = null) => {
  renderIn(locale, <OrderSteps steps={steps} delivery={delivery} />);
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

  // US2: the day the team agreed with the customer, in place of "Delivered" until it is.
  describe("with a delivery day", () => {
    const day = "2027-01-06";
    const agreed: OrderStep[] = [
      { key: "placed", state: "done", on: PLACED },
      { key: "ready", state: "now", on: STARTED },
      { key: "delivery", state: "next", on: day },
    ];
    const hours = { day, from: "10:00", to: "14:30", courier: null };

    it.each([
      ["en", "Delivery Wed 6 Jan10 am to 2:30 pm"],
      ["ar", "التوصيل الأربعاء 6 ينايرمن 10 صباحًا إلى 2:30 مساءً"],
    ] as const)("shows it last, with its hours (%s)", (locale, said) => {
      expect(texts(draw(agreed, locale, hours)).at(-1)).toBe(said);
      expect(screen.queryByRole("link")).toBeNull();
    });

    it("leaves out hours that were not agreed", () => {
      expect(texts(draw(agreed, "en", { ...hours, from: null, to: null })).at(-1)).toBe(
        "Delivery Wed 6 Jan",
      );
    });

    it.each([
      ["en", "Bosta brings it. Follow your parcel", "Follow your parcel"],
      ["ar", "يصلك مع Bosta. تتبّع شحنتك", "تتبّع شحنتك"],
    ] as const)(
      "names the courier, with the link to follow the parcel (%s)",
      (locale, said, link) => {
        const courier = { name: "Bosta", link: "https://bosta.example/track/7" };
        draw(agreed, locale, { ...hours, courier });
        const follow = screen.getByRole("link", { name: link });
        expect(follow.getAttribute("href")).toBe("https://bosta.example/track/7");
        expect(follow.closest("p")?.textContent).toBe(said);
      },
    );

    it("says a courier brings it when only one of the two is known", () => {
      draw(agreed, "en", { ...hours, courier: { name: null, link: "https://bosta.example/7" } });
      expect(screen.getByText(/^A courier brings it\./)).toBeTruthy();
      expect(screen.getByRole("link")).toBeTruthy();
    });

    it("has no link without one", () => {
      draw(agreed, "en", { ...hours, courier: { name: "Bosta", link: null } });
      expect(screen.getByText("Bosta brings it.")).toBeTruthy();
      expect(screen.queryByRole("link")).toBeNull();
    });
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
