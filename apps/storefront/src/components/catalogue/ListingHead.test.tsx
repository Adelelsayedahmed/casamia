import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIn } from "@/test/intl";
import { heard } from "@/test/shop-page";
import { type HeadLinks, ListingHead } from "./ListingHead";

// T039: how a shop page opens (A, Adel, 16 Dec 2026).
const photo = { src: "http://localhost:9000/static/living.jpg", alt: "A living room" };
const links: HeadLinks = {
  label: "In Living",
  items: [
    { name: "Sofas", path: "/shop/sofas", count: 12 },
    { name: "Armchairs", path: "/shop/armchairs", count: 1 },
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
      count={13}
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

  it("lists the sub-categories and how many pieces each has, 'All' first as the page itself", () => {
    head();
    const row = screen.getByRole("navigation", { name: "In Living" });
    const links = within(row).getAllByRole("link");
    expect(links.map((a) => [a.getAttribute("href"), a.getAttribute("aria-current")])).toEqual([
      ["/en/shop/living", "page"],
      ["/en/shop/sofas", null],
      ["/en/shop/armchairs", null],
    ]);
    // Seen as a small number, read aloud as what it is.
    expect(links.map((a) => a.querySelector("[aria-hidden]")?.textContent)).toEqual([
      "13",
      "12",
      "1",
    ]);
    expect(links.map(heard)).toEqual(["All 13 pieces", "Sofas 12 pieces", "Armchairs 1 piece"]);
  });

  it.each([
    ["no row", null],
    ["no sub-category with pieces", { label: "In Living", items: [] }],
  ])("has no row for a page with %s", (_, none) => {
    head({ links: none });
    expect(screen.queryByRole("navigation")).toBeNull();
  });
});
