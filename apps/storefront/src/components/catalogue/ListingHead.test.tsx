import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { type HeadLinks, ListingHead } from "./ListingHead";

// T039: how a shop page opens (A, Adel, 16 Dec 2026).
const photo = { src: "http://localhost:9000/static/living.jpg", alt: "A living room" };
const links: HeadLinks = {
  label: "In Living",
  items: [
    { name: "Sofas", path: "/shop/sofas" },
    { name: "Armchairs", path: "/shop/armchairs" },
  ],
};
const head = (changes: Partial<Parameters<typeof ListingHead>[0]> = {}) =>
  renderIn(
    "en",
    <ListingHead
      title="Living"
      line="Sofas, armchairs, TV units"
      path="/shop/living"
      photo={photo}
      links={links}
      {...changes}
    />,
  );

describe("ListingHead", () => {
  it("opens with the photo, loaded up front, and the title and line over it", () => {
    head();
    const opening = screen.getByRole("region", { name: "Living" });
    expect(opening.dataset.photoTop).toBe("0.5"); // the header sits over it until then
    const img = within(opening).getByRole("img", { name: "A living room" });
    expect(img.getAttribute("loading")).not.toBe("lazy");
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(within(opening).getByRole("heading", { level: 1, name: "Living" })).toBeTruthy();
    expect(within(opening).getByText("Sofas, armchairs, TV units")).toBeTruthy();
  });

  it("cuts a tall photo low, where the furniture is, unless the photo has a focus", () => {
    const { unmount } = head();
    expect(screen.getByRole("img").style.objectPosition).toBe("50% 70%");
    unmount();
    head({ photo: { ...photo, focus: "50% 60%" } });
    expect(screen.getByRole("img").style.objectPosition).toBe("50% 60%");
  });

  it("leaves the line out when the page has none", () => {
    const { container } = head({ line: null });
    expect(container.querySelector("p")).toBeNull();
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
      ["Armchairs", "/en/shop/armchairs", null],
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
