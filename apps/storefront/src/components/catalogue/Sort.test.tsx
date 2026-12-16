import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import { SortChoices, SortSelect } from "./Sort";

// T039, FR-029: the four sorts, as a list on computers and radio buttons on phones. How they
// change the address is in Filters.test.tsx.
const sorts = {
  en: ["Featured", "Newest", "Price, low to high", "Price, high to low"],
  ar: ["المختارة", "الأحدث", "السعر: من الأقل إلى الأعلى", "السعر: من الأعلى إلى الأقل"],
};

describe("SortSelect", () => {
  it.each(["en", "ar"] as const)("offers the sorts, the chosen one first shown (%s)", (locale) => {
    renderIn(locale, <SortSelect value="newest" onChange={() => undefined} />);
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(sorts[locale]);
    expect(screen.getByRole<HTMLOptionElement>("option", { name: sorts[locale][1] }).selected).toBe(
      true,
    );
  });

  it("gives the sort picked", async () => {
    const onChange = vi.fn();
    renderIn("en", <SortSelect value="owner" onChange={onChange} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Sort" }), "Newest");
    expect(onChange).toHaveBeenCalledExactlyOnceWith("newest");
  });
});

describe("SortChoices", () => {
  it.each(["en", "ar"] as const)("offers the sorts, the chosen one picked (%s)", (locale) => {
    renderIn(locale, <SortChoices value="price-asc" onChange={() => undefined} />);
    const radios = screen.getAllByRole<HTMLInputElement>("radio");
    expect(radios.map((r) => r.closest("label")?.textContent)).toEqual(sorts[locale]);
    expect(radios.map((r) => r.checked)).toEqual([false, false, true, false]);
  });

  it("gives the sort picked", async () => {
    const onChange = vi.fn();
    renderIn("en", <SortChoices value="owner" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Price, high to low" }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith("price-desc");
  });
});
