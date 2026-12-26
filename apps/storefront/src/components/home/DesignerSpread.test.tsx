import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BookingProvider } from "@/components/booking/BookingProvider";
import type { Locale } from "@/i18n/locales";
import { bookingRoutes } from "@/test/booking";
import { messages, renderIn } from "@/test/intl";
import { DesignerSpread } from "./DesignerSpread";

// T124, FR-032 (Adel, 11 Dec 2026, as in the mockup): the designer's photo beside a quote, who
// says it, a short text and a "Book a free consultation" button that opens the booking drawer.
const content = {
  en: {
    image: {
      src: "/img/s-studio.jpg",
      alt: "Our designer reviewing a floor plan",
      focus: "50% 40%",
    },
    quote: "We begin with how you live, then draw a piece that belongs only to your home.",
    by: "Head of Design, Casamia",
    text: "Every made-to-measure piece starts with a consultation, and it is 100% free.",
  },
  ar: {
    image: { src: "/img/s-studio.jpg", alt: "مصممتنا تراجع مخطط المكان" },
    quote: "نبدأ بطريقة عيشك، ثم نرسم قطعة لا تنتمي إلا لبيتك.",
    by: "رئيسة قسم التصميم، كازاميا",
    text: "كل قطعة حسب المقاس تبدأ باستشارة، وهي مجانية 100%.",
  },
} as const;

function renderSpread(locale: Locale) {
  renderIn(
    locale,
    <BookingProvider>
      <DesignerSpread {...content[locale]} />
    </BookingProvider>,
  );
}

describe("DesignerSpread", () => {
  it.each(["en", "ar"] as const)("shows the photo, quote, who says it and text (%s)", (locale) => {
    renderSpread(locale);
    const c = content[locale];
    expect(screen.getByRole("img").getAttribute("alt")).toBe(c.image.alt);
    const quote = screen.getByText(c.quote);
    expect(quote.closest("blockquote")).not.toBeNull();
    // The quote marks come from the page's language (CSS), not from the content.
    expect(quote.classList.contains("quoted")).toBe(true);
    expect(quote.closest("figure")?.querySelector("figcaption")?.textContent).toBe(c.by);
    expect(screen.getByText(c.text).tagName).toBe("P");
  });

  it("opens the booking drawer at the showroom from its button", async () => {
    vi.stubGlobal("fetch", bookingRoutes().fetch); // the drawer asks for its days (feature 005)
    const user = userEvent.setup();
    renderSpread("en");
    const m = messages.en.booking;
    await user.click(screen.getByRole("button", { name: m.open }));
    const dialog = screen.getByRole("dialog", { name: m.title });
    expect(
      within(dialog).getByRole<HTMLInputElement>("radio", { name: m.places.showroom }).checked,
    ).toBe(true);
    await within(dialog).findByRole("group", { name: m.time });
    vi.unstubAllGlobals();
  });
});
