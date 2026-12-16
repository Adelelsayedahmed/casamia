import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { type HeadLinks, ListingHead } from "./ListingHead";

// T039, T034: the top of a shop page (B, photo band).
const photo = { src: "http://localhost:9000/static/living.jpg", alt: "A living room" };
const links: HeadLinks = {
  label: "In Living",
  items: [
    { name: "Sofas", path: "/shop/sofas" },
    { name: "Bookcases", path: "/shop/bookcases" },
  ],
};
const head = (changes: Partial<Parameters<typeof ListingHead>[0]> = {}) =>
  renderIn(
    "en",
    <ListingHead
      title="Living"
      path="/shop/living"
      count={8}
      photo={photo}
      links={links}
      {...changes}
    />,
  );

describe("ListingHead", () => {
  it("shows the page's photo, loaded up front, with the title and count over it", () => {
    head();
    const img = screen.getByRole("img", { name: "A living room" });
    expect(img.getAttribute("loading")).not.toBe("lazy");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(screen.getByRole("heading", { level: 1, name: "Living" })).toBeTruthy();
    expect(screen.getByText("8 pieces")).toBeTruthy();
  });

  it("cuts the band low in the photo, where the furniture is, unless the photo has a focus", () => {
    const { unmount } = head();
    expect(screen.getByRole("img").style.objectPosition).toBe("50% 80%");
    unmount();
    head({ photo: { ...photo, focus: "50% 60%" } });
    expect(screen.getByRole("img").style.objectPosition).toBe("50% 60%");
  });

  it("shows the plain title and count without a photo", () => {
    head({ photo: null, count: 1 });
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByRole("heading", { level: 1, name: "Living" })).toBeTruthy();
    expect(screen.getByText("1 piece")).toBeTruthy();
  });

  it("lists the sub-categories, 'All' first as the page itself", () => {
    head();
    const row = screen.getByRole("navigation", { name: "In Living" });
    expect(
      within(row)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href"), a.getAttribute("aria-current")]),
    ).toEqual([
      ["All", "/en/shop/living", "page"],
      ["Sofas", "/en/shop/sofas", null],
      ["Bookcases", "/en/shop/bookcases", null],
    ]);
  });

  it.each([
    ["no row", null],
    ["no sub-category with pieces", { label: "In Living", items: [] }],
  ])("has no row for a page with %s", (_, none) => {
    head({ links: none });
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
