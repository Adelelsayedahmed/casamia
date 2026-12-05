import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { Link } from "./Link";

// T080, FR-026: links know which pages are built.
describe("Link", () => {
  it("links a built page in the page's language", () => {
    renderIn("ar", <Link href="/">Home</Link>);
    expect(screen.getByRole("link", { name: "Home" }).getAttribute("href")).toBe("/ar");
  });

  it("sends a page that is not built yet to coming soon", () => {
    renderIn("en", <Link href="/showroom">Showroom</Link>);
    expect(screen.getByRole("link", { name: "Showroom" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
  });

  it("opens another site in a new tab", () => {
    renderIn("en", <Link href="https://www.instagram.com/x/">Instagram</Link>);
    const link = screen.getByRole("link", { name: "Instagram" });
    expect(link.getAttribute("href")).toBe("https://www.instagram.com/x/");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
  });
});
