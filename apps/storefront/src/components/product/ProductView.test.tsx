import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { sofaPiece, storeFabrics } from "@/test/products";
import { ProductView } from "./ProductView";

// T060, FR-034 to FR-036, layout B (Adel, 17 Dec 2026): the page's details, and how a pick
// changes them through the page address.
const path = [
  { name: "Furniture", href: "/shop/furniture" },
  { name: "Living", href: "/shop/living" },
];
/** The page at an address; a pick changes the address, as Next.js does, and draws it again. */
function open(
  search = "",
  {
    locale = "en",
    product = sofaPiece(locale),
    steps = path,
    swatches = true,
  }: {
    locale?: Locale;
    product?: CatalogueProduct;
    steps?: typeof path;
    swatches?: boolean;
  } = {},
) {
  prefersReducedMotion(false);
  const at = (address: string) =>
    renderIn(
      locale,
      <ProductView
        product={product}
        fabrics={storeFabrics(locale)}
        path={steps}
        swatches={swatches}
        whatsApp="201120324907"
      />,
      undefined,
      undefined,
      address,
    );
  const address = vi.spyOn(window.history, "replaceState").mockImplementation((_, __, url) => {
    cleanup();
    at(String(url));
  });
  at(search);
  return address;
}
afterEach(() => {
  vi.restoreAllMocks();
});

const pick = (name: string) => {
  fireEvent.click(screen.getByRole("radio", { name }));
};
const picked = () =>
  screen
    .getAllByRole("radio")
    .filter((r) => (r as HTMLInputElement).checked)
    .map((r) => r.closest("label")?.textContent);
const rows = () =>
  screen.getAllByRole("term").map((dt) => [dt.textContent, dt.nextElementSibling?.textContent]);
const price = () => screen.getByText("VAT included").parentElement?.textContent;
const largePhoto = () =>
  within(screen.getByRole("button", { name: "See photo 1 larger" }))
    .getByRole("img")
    .getAttribute("alt");

describe("what a product page shows", () => {
  it("opens on the cheapest choice, whose price the cards show", () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Delta sofa" })).toBeTruthy();
    expect(screen.getByText("Solid beech frame")).toBeTruthy();
    expect(picked()).toEqual(["220.5 cm", "Linen"]);
    expect(price()).toBe("EGP 57,000 VAT included");
    expect(rows()).toEqual([
      ["Dimensions", "220.5 × 95 × 80 cm"],
      ["Making", "Ready to ship"],
      ["Delivery", "Delivered and installed by our team"],
      ["Returns", "Within 14 days, unused Returns policy"],
    ]);
    // Feature 006, FR-009: where its rules are.
    expect(screen.getByRole("link", { name: "Returns policy" }).getAttribute("href")).toBe(
      "/en/help/returns",
    );
    const about = screen.getByRole("heading", { level: 2, name: "About this piece" });
    expect(about.nextElementSibling?.textContent).toBe("A deep sofa for long evenings.");
    const care = screen.getByRole("heading", { level: 2, name: "Care" });
    expect(care.nextElementSibling?.textContent).toBe("Vacuum weekly.");
  });

  it("is in Arabic too", () => {
    open("v=variant_260_velvet", { locale: "ar" });
    expect(screen.getByRole("heading", { level: 1, name: "كنبة الدلتا" })).toBeTruthy();
    expect(rows()).toEqual([
      ["الأبعاد", "260 × 95 × 80 سم"],
      ["التصنيع", "يُصنع حسب الطلب خلال 6 أسابيع"],
      ["التوصيل", "يوصّلها فريقنا ويركّبها"],
      ["الإرجاع", "مصنوعة لك: تُرجع فقط إذا كانت بها مشكلة سياسة الإرجاع"],
    ]);
  });

  it("links to each category above it and to the fabric samples, and offers Add to bag", () => {
    open();
    const nav = screen.getByRole("navigation", { name: "Where it is in the shop" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]),
    ).toEqual([
      ["Furniture", "/en/shop/furniture"],
      ["Living", "/en/shop/living"],
    ]);
    expect(screen.getByRole("link", { name: "Order fabric samples" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Add to bag" })).toBeTruthy();
  });

  it("leaves out everything the owner has not filled in, with no pickers for a single choice", () => {
    const sofa = sofaPiece("en");
    const [only] = sofa.variants as [CatalogueProduct["variants"][number]];
    open("", {
      product: {
        ...sofa,
        materialLine: null,
        description: null,
        careNotes: null,
        leadTimeWeeks: null,
        variants: [{ ...only, widthCm: null }],
      },
      steps: [],
      swatches: false,
    });
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("heading", { level: 2 })).toBeNull();
    expect(screen.queryByText("Solid beech frame")).toBeNull();
    expect(screen.queryByRole("link", { name: "Order fabric samples" })).toBeNull();
    expect(rows()).toEqual([
      ["Delivery", "Delivered and installed by our team"],
      ["Returns", "Made for you: only if something is wrong with it Returns policy"],
    ]);
  });

  // T104 (feature 005, FR-035).
  it("says nothing of returns for a choice that is sold out", () => {
    const sofa = sofaPiece("en");
    open("", {
      product: {
        ...sofa,
        variants: sofa.variants.map((one) => ({ ...one, readyToShip: false, soldOut: true })),
      },
    });
    expect(rows()).toEqual([
      ["Dimensions", "220.5 × 95 × 80 cm"],
      ["Delivery", "Delivered and installed by our team"],
    ]);
  });

  it.each([
    [0, "Made to order in less than a week"],
    [1, "Made to order in 1 week"],
    [8, "Made to order in 8 weeks"],
  ])("says how long %i weeks of making is", (leadTimeWeeks, text) => {
    open("v=variant_220_velvet", { product: sofaPiece("en", { leadTimeWeeks }) });
    expect(rows()[1]).toEqual(["Making", text]);
  });
});

describe("picking a size and a fabric", () => {
  it("opens the choice a shared link names; an unknown one opens as without it", () => {
    open("v=variant_260_boucle");
    expect(picked()).toEqual(["260 cm", "Bouclé"]);
    expect(price()).toBe("EGP 75,000 VAT included");
    cleanup();
    open("v=gone");
    expect(picked()).toEqual(["220.5 cm", "Linen"]);
  });

  it("changes the price, dimensions, making time, photo and address with the pick", () => {
    const address = open();
    expect(largePhoto()).toBe("The Delta sofa in linen");
    pick("Velvet");
    expect(address).toHaveBeenLastCalledWith(null, "", "?v=variant_220_velvet");
    expect(picked()).toEqual(["220.5 cm", "Velvet"]);
    expect(price()).toBe("EGP 60,000 VAT included");
    expect(largePhoto()).toBe("The Delta sofa from the front");
    pick("260 cm");
    expect(address).toHaveBeenLastCalledWith(null, "", "?v=variant_260_velvet");
    expect(price()).toBe("EGP 71,000 VAT included");
    expect(rows().slice(0, 2)).toEqual([
      ["Dimensions", "260 × 95 × 80 cm"],
      ["Making", "Made to order in 6 weeks"],
    ]);
  });

  it("moves to the nearest choice when the pick does not go with the rest", () => {
    open("v=variant_260_velvet");
    pick("Linen"); // the larger size is not made in linen
    expect(picked()).toEqual(["220.5 cm", "Linen"]);
  });
});
