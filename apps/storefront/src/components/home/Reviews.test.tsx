import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/locales";
import { messages, renderIn } from "@/test/intl";
import { Reviews, type Review } from "./Reviews";

// T126, FR-036 (Adel, 11 Dec 2026, layout A): just before the footer, one review at a time,
// centred: the quote, the name or initials under it, and a "01 / 03" counter with Previous and
// Next. Nothing moves by itself. Hidden with no reviews; one review has no buttons. A review reads
// in its own language and direction, whatever the page's. Only the name and the words show.
const first: Review = { name: "N. H.", text: "The first placeholder review.", lang: "en" };
const second: Review = {
  name: "Sample review",
  text: "The second placeholder review.",
  lang: "en",
};
const arabic: Review = { name: "م. ع.", text: "مراجعة تجريبية ثالثة.", lang: "ar" };
const reviews = [first, second, arabic];

function renderReviews(locale: Locale, list: Review[]) {
  const view = renderIn(locale, <Reviews reviews={list} />);
  return { view, m: messages[locale].home };
}

const shown = () => screen.getByRole("figure");

describe("Reviews", () => {
  it("is hidden when there are no reviews", () => {
    const { view } = renderReviews("en", []);
    expect(view.container.innerHTML).toBe("");
  });

  it("shows a single review without a counter or buttons", () => {
    const { m } = renderReviews("en", [first]);
    const section = screen.getByRole("region", { name: m.reviews });
    expect(within(section).getByText("The first placeholder review.")).toBeTruthy();
    expect(within(section).getByText("N. H.")).toBeTruthy();
    expect(within(section).queryByRole("button")).toBeNull();
    expect(section.textContent).toBe(`${m.reviews}The first placeholder review.N. H.`);
  });

  it("shows one of many at a time, with a counter, Next and Previous going round", async () => {
    const user = userEvent.setup();
    const { m } = renderReviews("en", reviews);
    const section = screen.getByRole("region", { name: m.reviews });
    expect(within(shown()).getByText("The first placeholder review.")).toBeTruthy();
    expect(within(section).getByText("01 / 03")).toBeTruthy();

    await user.click(within(section).getByRole("button", { name: m.next }));
    expect(within(shown()).getByText("The second placeholder review.")).toBeTruthy();
    expect(within(section).getByText("02 / 03")).toBeTruthy();

    await user.click(within(section).getByRole("button", { name: m.next }));
    await user.click(within(section).getByRole("button", { name: m.next }));
    expect(within(shown()).getByText("The first placeholder review.")).toBeTruthy();

    await user.click(within(section).getByRole("button", { name: m.previous }));
    expect(within(shown()).getByText("مراجعة تجريبية ثالثة.")).toBeTruthy();
    expect(within(section).getByText("03 / 03")).toBeTruthy();
  });

  it("fades a review in only when the visitor changes it, never on its own when the page opens", async () => {
    const user = userEvent.setup();
    const { m } = renderReviews("en", reviews);
    expect(shown().classList).not.toContain("fade-in");

    await user.click(screen.getByRole("button", { name: m.next }));
    expect(shown().classList).toContain("fade-in");
    await user.click(screen.getByRole("button", { name: m.previous }));
    expect(shown().classList).toContain("fade-in");
  });

  it("announces the review that comes in, politely", () => {
    renderReviews("en", reviews);
    expect(shown().closest("[aria-live]")?.getAttribute("aria-live")).toBe("polite");
  });

  it("reads an Arabic review right to left on the English site, and an English one left to right on the Arabic site", async () => {
    const user = userEvent.setup();
    const { m } = renderReviews("en", [arabic, first]);
    expect(shown().getAttribute("lang")).toBe("ar");
    expect(shown().getAttribute("dir")).toBe("rtl");
    await user.click(screen.getByRole("button", { name: m.next }));
    expect(shown().getAttribute("lang")).toBe("en");
    expect(shown().getAttribute("dir")).toBe("ltr");
  });

  it("names the section and its buttons in Arabic", () => {
    const { m } = renderReviews("ar", reviews);
    const section = screen.getByRole("region", { name: m.reviews });
    expect(within(section).getByRole("button", { name: m.previous })).toBeTruthy();
    expect(within(section).getByRole("button", { name: m.next })).toBeTruthy();
    expect(shown().getAttribute("lang")).toBe("en");
  });

  it("lets a very long review wrap, even one long word", () => {
    const long = `${"A long review that goes on. ".repeat(30)}${"x".repeat(120)}`;
    renderReviews("en", [{ name: "Sample review", text: long, lang: "en" }]);
    const quote = screen.getByText(long.trim());
    expect(quote.className).toContain("[overflow-wrap:anywhere]");
  });
});
