import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import { storePages } from "@/test/categories";
import { renderIn } from "@/test/intl";
import { testFees } from "@/test/order";
import { InfoPage, type InfoPageProps } from "./InfoPage";

// Feature 006 T009, FR-004 to FR-008, contracts/pages.md "What a page shows".
const { seller: none, pages } = storePages();
const seller: InfoPageProps["seller"] = {
  name: { en: "Casamia for Furniture", ar: "كازاميا للأثاث" },
  address: { en: "1 Example Street\nAlexandria", ar: "1 شارع المثال\nالإسكندرية" },
  phone: "+20 3 (123) 4567",
  email: "hello@example.com",
  register: "12345",
  tax: "123-456-789",
};
const draw = (locale: Locale, props: Partial<InfoPageProps> = {}) =>
  renderIn(
    locale,
    <InfoPage
      page={pages.page_returns}
      links={[
        { label: "Delivery", href: "/help/delivery" },
        { label: "Returns", href: "/help/returns" },
      ]}
      current="/help/returns"
      seller={none}
      whatsApp="201234567890"
      {...props}
    />,
  );
const section = (name: string) =>
  within(screen.getByRole("heading", { level: 2, name }).parentElement as HTMLElement);

describe("a help or policy page", () => {
  it.each([
    ["en", "Last changed 1 January 2027"],
    ["ar", "آخر تعديل 1 يناير 2027"],
  ] as const)("shows its title, its day and every part (%s)", (locale, changed) => {
    const page = pages.page_returns;
    draw(locale);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(page.title[locale]);
    expect(screen.getByText(changed)).toBeTruthy();
    const headings = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(headings.slice(0, page.parts.length)).toEqual(page.parts.map((p) => p.heading[locale]));
  });

  it("lists the other pages, and marks this one", () => {
    draw("ar");
    const links = within(screen.getByRole("navigation", { name: "صفحات أخرى" })).getAllByRole(
      "link",
    );
    expect(links.map((a) => [a.getAttribute("href"), a.getAttribute("aria-current")])).toEqual([
      ["/ar/help/delivery", null],
      ["/ar/help/returns", "page"],
    ]);
  });

  describe("the delivery fees", () => {
    const rows = () =>
      within(screen.getByRole("table"))
        .getAllByRole("row")
        .slice(1)
        .map((row) => row.textContent);

    it("are each governorate's, by its name in the page's language", () => {
      draw("en", { fees: testFees() });
      expect(rows()).toEqual(["AlexandriaEGP 1,500", "GizaFree", "LuxorAsk on WhatsApp"]);
      expect(screen.getByRole("link", { name: "Ask on WhatsApp" }).getAttribute("href")).toBe(
        `https://wa.me/201234567890?text=${encodeURIComponent("Hello, I'd like to place an order with delivery to Luxor.")}`,
      );
    });

    it("are in Arabic, and say to ask while there is no WhatsApp number", () => {
      draw("ar", { fees: testFees(), whatsApp: "" });
      expect(rows()).toEqual(["الإسكندرية1,500 ج.م", "الجيزةمجانًا", "الأقصراسألنا"]);
    });

    it("are said to show at checkout when they can't be read, and aren't on another page", () => {
      const { unmount } = draw("en", { fees: null });
      expect(
        screen.getByText("The fees can't be shown right now. You will see yours at checkout."),
      ).toBeTruthy();
      unmount();
      draw("en");
      expect(screen.queryByRole("heading", { name: "Delivery fees" })).toBeNull();
    });
  });

  describe("the seller", () => {
    const shown = () => {
      const list = screen.getByText("Tax card").closest("dl") as HTMLElement;
      return [...list.querySelectorAll("dt")].map((dt) => [
        dt.textContent,
        dt.nextElementSibling?.textContent,
      ]);
    };

    it("is named with every detail, each with what it is", () => {
      draw("en", { seller, showSeller: true });
      expect(shown()).toEqual([
        ["Name", "Casamia for Furniture"],
        ["Address", "1 Example Street\nAlexandria"],
        ["Phone", "+20 3 (123) 4567"],
        ["Email", "hello@example.com"],
        ["Commercial register", "12345"],
        ["Tax card", "123-456-789"],
      ]);
      const phone = section("The seller").getByRole("link", { name: "+20 3 (123) 4567" });
      expect(phone.getAttribute("href")).toBe("tel:+2031234567");
      const email = section("The seller").getByRole("link", { name: "hello@example.com" });
      expect(email.getAttribute("href")).toBe("mailto:hello@example.com");
    });

    it("leaves out what is not entered, and itself when nothing is", () => {
      const { unmount } = draw("en", {
        seller: { ...none, tax: "123" },
        showSeller: true,
      });
      expect(shown()).toEqual([["Tax card", "123"]]);
      unmount();
      draw("en", { showSeller: true });
      expect(screen.queryByRole("heading", { name: "The seller" })).toBeNull();
    });

    it("is not on a page that doesn't say who sells", () => {
      draw("en", { seller });
      expect(screen.queryByText("Tax card")).toBeNull();
    });
  });

  describe("Questions?", () => {
    const ways = () =>
      section("Questions?")
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]);

    it("gives WhatsApp, the phone and the email, those there are", () => {
      const { unmount } = draw("en", { seller });
      expect(ways()).toEqual([
        ["WhatsApp", "https://wa.me/201234567890"],
        ["+20 3 (123) 4567", "tel:+2031234567"],
        ["hello@example.com", "mailto:hello@example.com"],
      ]);
      unmount();
      draw("en");
      expect(ways()).toEqual([["WhatsApp", "https://wa.me/201234567890"]]);
    });

    it("isn't asked while there is no way to answer", () => {
      draw("en", { whatsApp: "" });
      expect(screen.queryByRole("heading", { name: "Questions?" })).toBeNull();
    });
  });
});
