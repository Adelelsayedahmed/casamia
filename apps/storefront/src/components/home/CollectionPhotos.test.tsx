import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { LargePhoto } from "@/lib/catalog/listing";
import { renderIn } from "@/test/intl";
import { CollectionPhotos } from "./CollectionPhotos";

// T108, collections A (Adel, 17 Dec 2026): large photos after Picked for you.
const collection = (n: number): LargePhoto => ({
  id: `pcol_${String(n)}`,
  handle: `edit-${String(n)}`,
  name: `Edit ${String(n)}`,
  imageUrl: `/img/edit-${String(n)}.jpg`,
  imageAlt: `Photo ${String(n)}`,
  homeSection: "large_photo",
});
const collections = (count: number) => Array.from({ length: count }, (_, i) => collection(i + 1));

describe("CollectionPhotos", () => {
  it("leaves the section out when no collection is marked", () => {
    const { container } = renderIn("en", <CollectionPhotos collections={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("shows each one's photo, its name and the way to its page, in the order given", () => {
    renderIn("en", <CollectionPhotos collections={collections(2)} />);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Edit 1",
      "Edit 2",
    ]);
    expect(screen.getAllByRole("img").map((img) => img.getAttribute("alt"))).toEqual([
      "Photo 1",
      "Photo 2",
    ]);
    // Read aloud, each link says which collection it leads to.
    const link = screen.getByRole("link", { name: "Shop the collection Edit 2" });
    expect(link.textContent).toBe("Shop the collection");
    expect(link.getAttribute("href")).toBe("/en/collections/edit-2");
    expect(screen.getByRole("region", { name: "Edit 1" })).toBeTruthy();
  });

  it.each([
    [1, [true]],
    [2, [false, false]],
    [3, [false, false, true]],
  ])("gives one alone, or the last of %i, the full width", (count, wide) => {
    renderIn("ar", <CollectionPhotos collections={collections(count)} />);
    const photos = screen.getAllByRole("region");
    expect(photos.map((s) => s.className.includes("desktop:col-span-2"))).toEqual(wide);
    // The browser picks a file as wide as the photo is shown.
    expect(photos.map((s) => s.querySelector("img")?.getAttribute("sizes") === "100vw")).toEqual(
      wide,
    );
    expect(screen.getAllByRole("link", { name: /^تسوّق المجموعة/ })).toHaveLength(count);
  });
});
