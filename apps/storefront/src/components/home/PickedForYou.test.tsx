import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIn } from "@/test/intl";
import { PickedForYou, type PickedProduct } from "./PickedForYou";

// T100, FR-031: product cards with name, material and price in the page's language.
const products: PickedProduct[] = [
  {
    name: "Nile sofa",
    material: "Washed linen, oak",
    priceEgp: 48000,
    image: { src: "/img/sig-sofa.jpg", alt: "The Nile sofa" },
    href: "/p/nile-sofa",
  },
  {
    name: "Heliopolis chair",
    material: "Solid oak, linen seat",
    priceEgp: 6800,
    image: { src: "/img/pr-chair.jpg", alt: "The Heliopolis chair", focus: "85% 50%" },
    href: "/p/heliopolis-chair",
  },
];

/** React's warnings about two list items with the same key, while `draw` runs. */
function sameKeyWarnings(draw: () => void) {
  const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
  draw();
  const found = errors.mock.calls.filter((call) => call.join(" ").includes("same key"));
  errors.mockRestore();
  return found;
}

describe("PickedForYou", () => {
  it("shows a product picked twice as two cards", () => {
    const [first] = products as [PickedProduct, ...PickedProduct[]];
    const twice = [first, { ...first, material: "Bouclé, oak" }];
    expect(sameKeyWarnings(() => renderIn("en", <PickedForYou products={twice} />))).toEqual([]);
    expect(screen.getAllByRole("link", { name: /Nile sofa/ })).toHaveLength(2);
  });

  it("shows each product's photo, name, material and price in pounds", () => {
    renderIn("en", <PickedForYou products={products} />);
    expect(screen.getByRole("heading", { level: 2, name: "Picked for you" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "View all" }).getAttribute("href")).toBe(
      "/en/coming-soon",
    );
    const [sofa, chair] = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(sofa?.textContent).toBe("Nile sofaWashed linen, oakEGP 48,000");
    expect(chair?.textContent).toBe("Heliopolis chairSolid oak, linen seatEGP 6,800");
    expect(
      within(chair as HTMLElement)
        .getByRole("img")
        .getAttribute("alt"),
    ).toBe("The Heliopolis chair");
    expect(within(chair as HTMLElement).getByRole("img").style.objectPosition).toBe("85% 50%");
  });

  it("writes prices the Arabic way on the Arabic site", () => {
    renderIn(
      "ar",
      <PickedForYou products={[{ ...(products[0] as PickedProduct), name: "كنبة النيل" }]} />,
    );
    expect(screen.getByRole("heading", { name: "اخترنا لك" })).toBeTruthy();
    expect(screen.getByRole("listitem").textContent).toContain("48,000 ج.م");
  });

  it("is left out without products", () => {
    const { container } = renderIn("en", <PickedForYou products={[]} />);
    expect(container.innerHTML).toBe("");
  });

  it("keeps small text dark on its paper2 background (contrast, homepage-design.md)", () => {
    const { container } = renderIn("en", <PickedForYou products={products} />);
    expect(container.querySelector("section")?.className).toContain("bg-paper2");
    expect(container.querySelector("li .text-mute")).toBeNull();
  });
});
