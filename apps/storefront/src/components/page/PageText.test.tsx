import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { PageText } from "./PageText";

// Feature 006 T009, FR-003, research R2: what the owner types, as the site draws it.
describe("a page's text", () => {
  it("has paragraphs, lists, and links in the visitor's language", () => {
    const { container } = renderIn(
      "ar",
      <PageText
        text={
          "One\nline.\n\nSee:\n- [Care](/help/care), first\n- [the law](https://example.com/law)"
        }
      />,
    );
    expect([...container.querySelectorAll("p")].map((p) => p.textContent)).toEqual([
      "One\nline.",
      "See:",
    ]);
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Care, first",
      "the law",
    ]);
    const link = (name: string) => screen.getByRole("link", { name });
    expect(link("Care").getAttribute("href")).toBe("/ar/help/care");
    expect(link("the law").getAttribute("href")).toBe("https://example.com/law");
    expect(link("the law").getAttribute("target")).toBe("_blank");
  });

  it("is never read as HTML", () => {
    const { container } = renderIn("en", <PageText text={"<b>x</b><script>y</script>"} />);
    expect(container.querySelector("b, script")).toBeNull();
    expect(container.textContent).toBe("<b>x</b><script>y</script>");
  });
});
