import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { LanguageSwitch, switchedPath } from "./LanguageSwitch";

// T061, FR-013, FR-014: the same page in the other language; the choice is remembered.
describe("LanguageSwitch", () => {
  afterEach(() => {
    document.cookie = "NEXT_LOCALE=; max-age=0; path=/";
  });

  it("links to the same page in Arabic, labelled in Arabic", () => {
    renderIn("en", <LanguageSwitch />, "/en/coming-soon");
    const link = screen.getByRole("link", { name: "اقرأ الموقع بالعربية" });
    expect(link.getAttribute("href")).toBe("/ar/coming-soon");
    expect(link.textContent).toBe("العربية");
    expect(link.getAttribute("lang")).toBe("ar");
    expect(link.getAttribute("hreflang")).toBe("ar");
  });

  it("links to the same page in English from Arabic", () => {
    renderIn("ar", <LanguageSwitch />, "/ar");
    const link = screen.getByRole("link", { name: "Read the site in English" });
    expect(link.getAttribute("href")).toBe("/en");
    expect(link.getAttribute("lang")).toBe("en");
  });

  it("remembers the choice in NEXT_LOCALE", async () => {
    renderIn("en", <LanguageSwitch />, "/en");
    const link = screen.getByRole("link");
    link.addEventListener("click", (event) => {
      event.preventDefault(); // stay on the test page
    });
    await userEvent.click(link);
    expect(document.cookie).toContain("NEXT_LOCALE=ar");
  });

  it.each([
    ["/en", "ar", "/ar"],
    ["/en/shop/living", "ar", "/ar/shop/living"],
    ["/ar/coming-soon", "en", "/en/coming-soon"],
    ["/english", "ar", "/ar/english"],
  ] as const)("switches %s to %s as %s", (path, to, expected) => {
    expect(switchedPath(path, to)).toBe(expected);
  });
});
