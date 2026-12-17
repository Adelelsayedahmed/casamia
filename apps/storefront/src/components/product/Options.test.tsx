import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { Choice } from "@/lib/catalog/choice";
import { renderIn } from "@/test/intl";
import { sofaPiece, storeFabrics } from "@/test/products";
import { Options } from "./Options";

// T060, FR-034, FR-035: the size and fabric pickers.
const onPick = vi.fn<(optionId: string, valueId: string) => void>();
function show(locale: Locale, choice: string, fabrics = storeFabrics(locale)) {
  const product = sofaPiece(locale);
  const current = product.variants.find((v) => v.id === choice) as Choice;
  renderIn(
    locale,
    <Options product={product} current={current} fabrics={fabrics} onPick={onPick} />,
  );
}
const group = (name: string) => screen.getByRole("group", { name });
const radio = (name: string) => screen.getByRole("radio", { name });

describe("Options", () => {
  it.each([
    ["en", "Size 220.5 cm", ["220.5 cm", "260 cm"], "Fabric Velvet", ["Velvet", "Linen", "Bouclé"]],
    ["ar", "المقاس 220.5 سم", ["220.5 سم", "260 سم"], "القماش قطيفة", ["قطيفة", "كتان", "بوكليه"]],
  ] as const)(
    "shows sizes then fabrics, in the owner's order, with what is picked by name (%s)",
    (locale, size, sizes, fabric, fabrics) => {
      show(locale, "variant_220_velvet");
      const groups = screen.getAllByRole("group");
      expect(groups.map((g) => g.querySelector("legend")?.textContent)).toEqual([size, fabric]);
      expect(
        groups.map((g) =>
          within(g)
            .getAllByRole("radio")
            .map((r) => r.closest("label")?.textContent),
        ),
      ).toEqual([sizes, fabrics]);
      expect((radio(fabrics[0]) as HTMLInputElement).checked).toBe(true);
      expect((radio(fabrics[1]) as HTMLInputElement).checked).toBe(false);
    },
  );

  it("shows each fabric's photo, and a plain circle for one without", () => {
    show("en", "variant_220_velvet");
    const photo = (name: string) =>
      decodeURIComponent(radio(name).closest("label")?.querySelector("img")?.src ?? "none");
    expect(photo("Velvet")).toContain("f-velvet.jpg");
    expect(photo("Linen")).toContain("f-linen.jpg");
    expect(photo("Bouclé")).toBe("none"); // in the library, without a photo
  });

  it("still names the fabrics when the library could not be read", () => {
    show("en", "variant_220_velvet", []);
    expect(within(group("Fabric Velvet")).getAllByRole("radio")).toHaveLength(3);
    expect(document.querySelector("img")).toBeNull();
  });

  it("shows a value that does not go with the other picks lighter, and it can still be picked", () => {
    show("en", "variant_260_velvet");
    const lighter = (name: string) =>
      radio(name).closest("label")?.className.includes("opacity-55");
    expect(lighter("Linen")).toBe(true); // the larger size is not made in linen
    expect(lighter("Bouclé")).toBe(false);
    fireEvent.click(radio("Linen"));
    expect(onPick).toHaveBeenLastCalledWith("opt_fabric", "optval_linen");
  });

  it("names the option alone when the choice has no value for it", () => {
    const product = sofaPiece("en");
    const [first] = product.variants as [Choice];
    renderIn(
      "en",
      <Options
        product={product}
        current={{ ...first, optionValueIds: ["optval_220"] }}
        fabrics={[]}
        onPick={onPick}
      />,
    );
    expect(group("Fabric").querySelector("legend")?.textContent.trim()).toBe("Fabric");
  });

  it("names another option of the product's own as the owner does", () => {
    const product = sofaPiece("en", {
      options: [
        {
          id: "opt_legs",
          title: "Legs",
          shared: false,
          values: [
            { id: "oak", value: "Oak", rank: 0 },
            { id: "brass", value: "Brass", rank: 1 },
          ],
        },
        {
          id: "opt_size",
          title: "Maat",
          shared: false,
          values: [
            { id: "s220", value: "220 cm", rank: 0 },
            { id: "s260", value: "260 cm", rank: 1 },
          ],
        },
      ],
    });
    const [first] = product.variants as [Choice];
    const choice = (size: string, legs: string, lengthCm: number) => ({
      ...first,
      id: `${size}-${legs}`,
      optionValueIds: [size, legs],
      lengthCm,
    });
    const variants = [
      choice("s220", "oak", 220),
      choice("s260", "oak", 260),
      choice("s220", "brass", 220),
    ];
    renderIn(
      "en",
      <Options
        product={{ ...product, variants }}
        current={variants[0] as Choice}
        fabrics={[]}
        onPick={onPick}
      />,
    );
    expect(screen.getAllByRole("group").map((g) => g.querySelector("legend")?.textContent)).toEqual(
      ["Size 220 cm", "Legs Oak"],
    );
  });
});

describe("Options on a product that takes custom sizes (US4)", () => {
  const open = vi.fn();
  function custom(size: string | null, change: Parameters<typeof sofaPiece>[1] = {}) {
    const product = sofaPiece("en", {
      sizeRule: {
        lengthCm: { min: 130, max: 320 },
        widthCm: { min: 75, max: 120 },
        heightCm: { min: 65, max: 100 },
      },
      ...change,
    });
    renderIn(
      "en",
      <Options
        product={product}
        current={product.variants[0] as Choice}
        fabrics={[]}
        onPick={onPick}
        custom={{ size, open, controls: <p>The sliders</p> }}
      />,
    );
  }
  const boxes = () =>
    within(screen.getAllByRole("group")[0] as HTMLElement)
      .getAllByRole<HTMLInputElement>("radio")
      .map((r) => [r.closest("label")?.textContent, r.checked]);

  it("has Custom size as the last box of the sizes, which opens the sliders", () => {
    custom(null);
    expect(boxes()).toEqual([
      ["220.5 cm", true],
      ["260 cm", false],
      ["Custom size", false],
    ]);
    expect(screen.queryByText("The sliders")).toBeNull();
    fireEvent.click(radio("Custom size"));
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("shows the size set beside Size, and the sliders under the boxes", () => {
    custom("242 × 100 × 85 cm");
    expect(group("Size 242 × 100 × 85 cm")).toBeTruthy();
    expect(boxes().filter(([, checked]) => checked)).toEqual([["Custom size", true]]);
    expect(screen.getByText("The sliders")).toBeTruthy();
    fireEvent.click(radio("260 cm"));
    expect(onPick).toHaveBeenLastCalledWith("opt_size", "optval_260");
  });

  it("offers its one measurement beside it on a product with fabrics only", () => {
    const { options } = sofaPiece("en");
    const onlyFabrics = { options: options.filter((option) => option.shared) };
    custom(null, onlyFabrics);
    expect(boxes()).toEqual([
      ["220.5 × 95 × 80 cm", true],
      ["Custom size", false],
    ]);
    cleanup();
    custom("242 × 100 × 85 cm", onlyFabrics);
    fireEvent.click(radio("220.5 × 95 × 80 cm"));
    expect(onPick).toHaveBeenLastCalledWith("one-size", "one-size");
    cleanup();
    const [first] = sofaPiece("en").variants as [Choice];
    custom(null, { ...onlyFabrics, variants: [{ ...first, heightCm: null }] });
    expect(boxes()[0]).toEqual(["Size", true]); // nobody has typed its height yet
  });
});
