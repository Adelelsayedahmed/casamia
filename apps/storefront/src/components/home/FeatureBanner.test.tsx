import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { NavCategory } from "@/lib/catalog/navigation";
import { renderIn } from "@/test/intl";
import { FeatureBanner } from "./FeatureBanner";

// T099, FR-030: the Mattresses banner is one photo, one line and a link to Mattresses, from the
// category marked for it (content-model.md), in both languages. The link keeps the name as the
// admin wrote it, and the photo is cropped at its centre (Adel, 11 Dec 2026).
const mattresses: NavCategory = {
  id: "cat_mattresses",
  handle: "mattresses",
  name: "Mattresses",
  caption: "Mattresses, for every kind of sleep.",
  imageUrl: "/img/mattress.jpg",
  imageAlt: "A bed made with white linen",
  homeSection: "mattress_banner",
  rank: 1,
  productCount: 0,
  children: [],
};

describe("FeatureBanner", () => {
  it("shows the category's photo, its caption as the line, and a link to it", () => {
    renderIn("en", <FeatureBanner category={mattresses} />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    expect(screen.getByRole("img").getAttribute("alt")).toBe("A bed made with white linen");
    expect(
      screen.getByRole("heading", { level: 2, name: "Mattresses, for every kind of sleep." }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Shop Mattresses" }).getAttribute("href")).toBe(
      "/en/shop/mattresses",
    );
    expect(screen.getByRole("region").dataset.section).toBe("mattress_banner");
  });

  it("keeps the name's capitals as the admin wrote them", () => {
    renderIn(
      "en",
      <FeatureBanner category={{ ...mattresses, handle: "zamalek", name: "Zamalek" }} />,
    );
    expect(screen.getByRole("link", { name: "Shop Zamalek" }).getAttribute("href")).toBe(
      "/en/shop/zamalek",
    );
    expect(screen.queryByRole("link", { name: "Shop zamalek" })).toBeNull();
  });

  it("crops the photo at its centre, with no fixed point", () => {
    renderIn("en", <FeatureBanner category={mattresses} />);
    const img = screen.getByRole("img");
    expect(img.className).toContain("object-cover");
    expect(img.style.objectPosition).toBe("");
    expect(img.getAttribute("style") ?? "").not.toContain("object-position");
  });

  it("speaks Arabic", () => {
    renderIn(
      "ar",
      <FeatureBanner
        category={{ ...mattresses, name: "المراتب", caption: "مراتب تناسب كل طريقة نوم." }}
      />,
    );
    expect(screen.getByRole("heading", { name: "مراتب تناسب كل طريقة نوم." })).toBeTruthy();
    expect(screen.getByRole("link", { name: "تسوّق المراتب" })).toBeTruthy();
  });

  it("uses the name without a caption, and a plain band with dark text without a photo", () => {
    const { container } = renderIn(
      "en",
      <FeatureBanner category={{ ...mattresses, caption: null, imageUrl: null }} />,
    );
    expect(screen.getByRole("heading", { name: "Mattresses" })).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelector(".text-ink")).not.toBeNull();
    expect(container.querySelector(".text-white")).toBeNull();
  });
});
