import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { MadeToMeasure } from "./MadeToMeasure";

// T124, FR-032 (Adel, 11 Dec 2026, as in the mockup): one full-width photo and one line, nothing
// else: no label, no link. The header's "Made to measure" link scrolls here (#made-to-measure).
const image = {
  src: "/img/workshop.jpg",
  alt: "Hands marking a length of pale wood with a pencil, among shavings in the workshop",
  focus: "50% 60%",
};

describe("MadeToMeasure", () => {
  it("shows one photo and one line, and nothing to click", () => {
    renderIn("en", <MadeToMeasure image={image} line={"Made to measure,\ndesigned with you."} />);
    const section = screen.getByRole("region", { name: "Made to measure, designed with you." });
    expect(section.id).toBe("made-to-measure");
    expect(section.dataset.section).toBe("made_to_measure");
    const photo = within(section).getByRole("img");
    expect(photo.getAttribute("alt")).toBe(image.alt);
    expect(photo.style.objectPosition).toBe("50% 60%");
    expect(within(section).getAllByRole("img")).toHaveLength(1);
    expect(within(section).queryByRole("link")).toBeNull();
    expect(within(section).queryByRole("button")).toBeNull();
  });

  it("breaks the line where the content says, in Arabic too", () => {
    renderIn("ar", <MadeToMeasure image={image} line={"مُفصَّل على مقاسك،\nومُصمَّم معك."} />);
    const heading = screen.getByRole("heading", { level: 2 });
    expect([...heading.children].map((line) => line.textContent.trim())).toEqual([
      "مُفصَّل على مقاسك،",
      "ومُصمَّم معك.",
    ]);
  });
});
