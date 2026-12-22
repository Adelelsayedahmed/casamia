import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { messages, renderIn } from "@/test/intl";
import { testFees } from "@/test/order";
import type { Locale } from "@/i18n/locales";
import { canOrderTo, GovernorateFee } from "./GovernorateFee";

// T047, FR-011, research R5: the governorates in the page's language, the fee once, 0 as Free, no
// fee with WhatsApp, and none with a fee: online orders are not open yet.
const draw = (
  locale: Locale,
  value: string,
  fees = testFees(),
  more: { error?: string; whatsApp?: string; onChange?: (code: string) => void } = {},
) =>
  renderIn(
    locale,
    <GovernorateFee
      fees={fees}
      value={value}
      onChange={more.onChange ?? (() => undefined)}
      error={more.error}
      whatsApp={more.whatsApp ?? "201120324907"}
    />,
  );
const list = (locale: Locale) =>
  screen.getByRole<HTMLSelectElement>("combobox", { name: messages[locale].checkout.governorate });
const whatsApp = () => screen.queryByRole("link", { name: messages.en.checkout.whatsApp });

describe("GovernorateFee", () => {
  it.each([
    ["en", ["Choose your governorate", "Alexandria", "Giza", "Luxor"]],
    ["ar", ["اختر محافظتك", "الإسكندرية", "الجيزة", "الأقصر"]],
  ] as const)("lists the governorates in the page's language (%s)", (locale, names) => {
    const onChange = vi.fn();
    draw(locale, "", testFees(), { onChange });
    expect([...list(locale).options].map((option) => option.textContent)).toEqual(names);
    expect(list(locale).options[0]?.disabled).toBe(true);
    fireEvent.change(list(locale), { target: { value: "eg-gz" } });
    expect(onChange).toHaveBeenCalledWith("eg-gz");
  });

  it.each([
    ["en", "eg-alx", "Delivery to Alexandria: EGP 1,500, once for the whole order."],
    ["en", "eg-gz", "Delivery to Giza: Free, once for the whole order."],
    ["ar", "eg-alx", "التوصيل إلى الإسكندرية: 1,500 ج.م، مرة واحدة للطلب كله."],
    ["ar", "eg-gz", "التوصيل إلى الجيزة: مجانًا، مرة واحدة للطلب كله."],
  ] as const)("shows the fee once for the whole order (%s, %s)", (locale, code, text) => {
    draw(locale, code);
    expect(screen.getByText(text)).toBeTruthy();
    expect(canOrderTo(testFees(), code)).toBe(true);
  });

  it("says a governorate without a fee can't be booked online, offers WhatsApp, and holds Place order", () => {
    draw("en", "eg-lx");
    expect(
      screen.getByText(
        "Delivery to Luxor can't be booked online yet. Message us on WhatsApp and we'll arrange it.",
      ),
    ).toBeTruthy();
    expect(whatsApp()?.getAttribute("href")).toBe(
      `https://wa.me/201120324907?text=${encodeURIComponent("Hello, I'd like to place an order with delivery to Luxor.")}`,
    );
    expect(canOrderTo(testFees(), "eg-lx")).toBe(false);
  });

  it("says online orders are not open yet when no governorate has a fee", () => {
    const none = testFees({ "eg-alx": null, "eg-gz": null });
    draw("en", "", none);
    expect(
      screen.getByText("Online orders aren't open yet. Message us on WhatsApp to order."),
    ).toBeTruthy();
    expect(whatsApp()?.getAttribute("href")).toContain(
      encodeURIComponent("Hello, I'd like to place an order."),
    );
    expect(canOrderTo(none, "")).toBe(false);
    expect(canOrderTo(testFees(), "")).toBe(true);
  });

  it("offers no WhatsApp link when the shop has no number", () => {
    draw("en", "eg-lx", testFees(), { whatsApp: "" });
    expect(whatsApp()).toBeNull();
  });

  it("shows its message under the list", () => {
    draw("en", "", testFees(), { error: "Please choose your governorate." });
    expect(list("en").getAttribute("aria-invalid")).toBe("true");
    const message = document.getElementById(list("en").getAttribute("aria-describedby") as string);
    expect(message?.textContent).toBe("Please choose your governorate.");
  });
});
