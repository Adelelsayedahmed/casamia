import { fireEvent, screen, within } from "@testing-library/react";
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
});
