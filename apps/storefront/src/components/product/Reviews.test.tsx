import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Review } from "@/lib/catalog/reviews";
import { renderIn } from "@/test/intl";
import { Reviews } from "./Reviews";

// T134, FR-046 (Adel, 19 Dec 2026, option A, https://claude.ai/artifact/VdRa5fS2j9DACuk1Xbquy1#a):
// a product's approved reviews in a section of their own under the piece: the title and the count,
// then every review, newest first as the backend gives them, its text in the large serif with the
// name and the date under it. Each text keeps its own language and direction; the name and date
// follow the page. No reviews, no section. No stars (spec Assumptions).
const arabic: Review = {
  id: "rev_arabic",
  name: "منى",
  text: "صنعة جميلة والتوصيل في موعده.",
  lang: "ar",
  // 00:30 on 13 November in Egypt, still the 12th in UTC.
  date: "2026-11-12T22:30:00.000Z",
};
const english: Review = {
  id: "rev_english",
  name: "Karim S.",
  text: "Beautifully made, and the linen is softer than it looks.",
  lang: "en",
  date: "2026-10-04T09:00:00.000Z",
};

const section = (name: string) => screen.getByRole("region", { name });
const items = () => within(screen.getByRole("list")).getAllByRole("listitem");

describe("Reviews on a product's page", () => {
  it("has no section without reviews", () => {
    const { container } = renderIn("en", <Reviews reviews={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("lists every review in the order given, with its count, name and date", () => {
    renderIn("en", <Reviews reviews={[arabic, english]} />);
    const reviews = section("Reviews");
    expect(within(reviews).getByRole("heading", { level: 2, name: "Reviews" })).toBeTruthy();
    expect(within(reviews).getByText("2 reviews")).toBeTruthy();
    expect(items().map((li) => li.textContent)).toEqual([
      "صنعة جميلة والتوصيل في موعده.منى·13 November 2026",
      "Beautifully made, and the linen is softer than it looks.Karim S.·4 October 2026",
    ]);
  });

  it("counts one review as one", () => {
    renderIn("en", <Reviews reviews={[english]} />);
    expect(screen.getByText("1 review")).toBeTruthy();
  });

  it("keeps an Arabic review right to left on the English page, its name and date in the page's direction", () => {
    renderIn("en", <Reviews reviews={[arabic, english]} />);
    const [first, second] = items() as [HTMLElement, HTMLElement];
    const words = within(first).getByText(arabic.text);
    expect([words.getAttribute("lang"), words.getAttribute("dir")]).toEqual(["ar", "rtl"]);
    const name = within(first).getByText(arabic.name);
    expect([name.tagName, name.getAttribute("lang")]).toEqual(["BDI", "ar"]);
    expect(name.closest("[dir]")?.getAttribute("dir")).not.toBe("rtl");
    const englishWords = within(second).getByText(english.text);
    expect([englishWords.getAttribute("lang"), englishWords.getAttribute("dir")]).toEqual([
      "en",
      "ltr",
    ]);
  });

  it("writes its title, count and dates in Arabic on the Arabic page, with Western digits", () => {
    renderIn("ar", <Reviews reviews={[arabic, english]} />);
    const reviews = section("التقييمات");
    expect(within(reviews).getByText("تقييمان")).toBeTruthy();
    expect(within(reviews).getByText("13 نوفمبر 2026")).toBeTruthy();
    expect(within(reviews).getByText("4 أكتوبر 2026")).toBeTruthy();
    // An English review reads left to right on the Arabic page.
    expect(within(reviews).getByText(english.text).getAttribute("dir")).toBe("ltr");
  });

  it.each([
    [3, "3 تقييمات"],
    [11, "11 تقييمًا"],
  ])("counts %d reviews in Arabic", (count, words) => {
    const many = Array.from({ length: count }, (_, i) => ({ ...english, id: `rev_${String(i)}` }));
    renderIn("ar", <Reviews reviews={many} />);
    expect(screen.getByText(words)).toBeTruthy();
  });
});
