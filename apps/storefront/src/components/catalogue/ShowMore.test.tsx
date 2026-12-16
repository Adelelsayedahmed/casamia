import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { ShowMore } from "./ShowMore";

// T039, FR-030, Show more B.
describe("ShowMore", () => {
  it.each([
    ["en", "24 of 31 pieces", "Show more"],
    ["ar", "24 من 31 قطعة", "اعرض المزيد"],
  ] as const)("says how many are shown and links to 24 more (%s)", (locale, count, more) => {
    const { container } = renderIn(
      locale,
      <ShowMore shown={24} total={31} href={`/${locale}/shop?shown=48`} />,
    );
    expect(screen.getByText(count)).toBeTruthy();
    expect(screen.getByRole("link", { name: more }).getAttribute("href")).toBe(
      `/${locale}/shop?shown=48`,
    );
    expect(container.querySelector<HTMLElement>("[style]")?.style.width).toBe("77%");
  });

  it("is left out when every piece is shown", () => {
    const { container } = renderIn("en", <ShowMore shown={24} total={24} href="/en/shop" />);
    expect(container.innerHTML).toBe("");
  });
});
