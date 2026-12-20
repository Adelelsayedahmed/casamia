import { act, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { bagChanged } from "@/lib/bag/count";
import { renderIn } from "@/test/intl";
import { BagCount } from "./BagCount";

// T016, FR-005: "Bag (n)" counts the pieces in the shopper's bag, from `casamia_bag_n`.
afterEach(() => {
  document.cookie = "casamia_bag_n=; path=/; max-age=0";
});

describe("BagCount", () => {
  it("says Bag (0) and links to the bag without a bag", () => {
    renderIn("en", <BagCount />);
    expect(screen.getByRole("link", { name: "Bag (0)" }).getAttribute("href")).toBe("/en/bag");
  });

  it.each([
    ["en", "Bag (3)"],
    ["ar", "الحقيبة (3)"],
  ] as const)("counts the pieces in the cookie (%s)", (locale, name) => {
    document.cookie = "casamia_bag_n=3; path=/";
    renderIn(locale, <BagCount className="justify-self-end" />);
    const link = screen.getByRole("link", { name });
    expect(link.getAttribute("href")).toBe(`/${locale}/bag`);
    expect(link.className).toBe("justify-self-end");
  });

  it("follows a change the page makes", () => {
    renderIn("en", <BagCount />);
    document.cookie = "casamia_bag_n=2; path=/";
    act(() => {
      bagChanged();
    });
    expect(screen.getByRole("link", { name: "Bag (2)" })).toBeTruthy();
  });
});
