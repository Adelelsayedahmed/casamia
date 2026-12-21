import { describe, expect, it } from "vitest";
import {
  chosen,
  choose,
  dimensions,
  making,
  offered,
  photosOf,
  pickers,
  sizeOption,
  valueOf,
} from "./choice.ts";
import type { SizeRule } from "./custom-size.ts";
import type { CatalogueProduct } from "./snapshot.ts";

// T059, FR-034, FR-035: the choice a product page shows, and what the shopper can pick.
type Choice = CatalogueProduct["variants"][number];

const choice = (id: string, values: string[], priceEgp: number, change: Partial<Choice> = {}) => ({
  id,
  title: id,
  optionValueIds: values,
  lengthCm: 220,
  widthCm: 95,
  heightCm: 80,
  priceEgp,
  regularPriceEgp: priceEgp,
  onSale: false,
  readyToShip: false,
  soldOut: false,
  ...change,
});

const size = {
  id: "opt_size",
  title: "Size",
  shared: false,
  values: [
    { id: "s260", value: "260 cm", rank: 1 },
    { id: "s220", value: "220 cm", rank: 0 },
  ],
};
const fabric = {
  id: "opt_fabric",
  title: "Fabric",
  shared: true,
  values: [
    { id: "velvet", value: "Velvet", rank: 0 },
    { id: "linen", value: "Linen", rank: 1 },
    { id: "boucle", value: "Bouclé", rank: 2 },
    { id: "wool", value: "Wool", rank: 3 }, // in the library, but this sofa does not offer it
  ],
};

const sofa: CatalogueProduct = {
  id: "prod_nile",
  handle: "nile-sofa",
  name: "Nile sofa",
  materialLine: null,
  description: null,
  careNotes: null,
  createdAt: "2026-12-01T00:00:00.000Z",
  rank: null,
  photos: [
    { url: "https://files.example.test/front.jpg", alt: "Front", variantIds: [] },
    { url: "https://files.example.test/linen.jpg", alt: "In linen", variantIds: ["220-linen"] },
    { url: "https://files.example.test/room.jpg", alt: "Room", variantIds: [] },
  ],
  categoryIds: [],
  collectionId: null,
  tags: [],
  options: [fabric, size],
  variants: [
    choice("220-velvet", ["s220", "velvet"], 75_000),
    choice("220-linen", ["s220", "linen"], 68_000),
    choice("220-boucle", ["s220", "boucle"], 72_000),
    choice("260-velvet", ["s260", "velvet"], 87_500, { lengthCm: 260.5 }),
    choice("260-linen", ["s260", "linen"], 80_000),
  ],
  leadTimeWeeks: 6,
  deliveryClass: "team",
  sizeRule: null,
};
const at = (id: string) => sofa.variants.find((c) => c.id === id) as Choice;

describe("pickers", () => {
  it("offers the sizes first, then the fabrics, each in the owner's order and only those used", () => {
    expect(pickers(sofa).map((o) => [o.title, o.values.map((v) => v.value)])).toEqual([
      ["Size", ["220 cm", "260 cm"]],
      ["Fabric", ["Velvet", "Linen", "Bouclé"]],
    ]);
  });

  it("offers nothing to pick for a product with one choice, or for an option with one value", () => {
    const single = { ...sofa, variants: [at("220-velvet")] };
    expect(pickers(single)).toEqual([]);
    const oneSize = { ...sofa, variants: [at("220-velvet"), at("220-linen")] };
    expect(pickers(oneSize).map((o) => o.title)).toEqual(["Fabric"]);
  });

  it.each([
    [
      ["s260", "s220"],
      ["s220", "s260"],
    ],
    [
      ["s220", "s260"],
      ["s220", "s260"],
    ],
  ])("orders values without a rank after those with one (given as %j)", (given, shown) => {
    const values = given.map((id) =>
      id === "s220" ? { id, value: "220 cm", rank: 0 } : { id, value: "260 cm", rank: null },
    );
    const unranked = { ...sofa, options: [{ ...size, values }] };
    expect(pickers(unranked)[0]?.values.map((v) => v.id)).toEqual(shown);
  });
});

describe("chosen", () => {
  it("shows the choice the address names", () => {
    expect(chosen(sofa, "260-velvet").id).toBe("260-velvet");
  });

  it("opens on the cheapest choice, the price the cards show, without one or with an unknown one", () => {
    expect(chosen(sofa, undefined).id).toBe("220-linen");
    expect(chosen(sofa, "nope").id).toBe("220-linen");
  });

  it("opens on the first size and fabric when choices cost the same", () => {
    const same = {
      ...sofa,
      variants: sofa.variants.map((c) => ({ ...c, priceEgp: 50_000 })),
    };
    expect(chosen(same, undefined).id).toBe("220-velvet");
    const reversed = { ...same, variants: [...same.variants].reverse() };
    expect(chosen(reversed, undefined).id).toBe("220-velvet");
  });

  it("keeps the given order for choices that differ in nothing the shopper picks", () => {
    const twins = { ...sofa, options: [], variants: [choice("a", [], 10), choice("b", [], 10)] };
    expect(chosen(twins, undefined).id).toBe("a");
  });
});

describe("choose and offered", () => {
  it("keeps the other picks: a new fabric in the same size, a new size in the same fabric", () => {
    expect(choose(sofa, at("220-velvet"), "opt_fabric", "linen").id).toBe("220-linen");
    expect(choose(sofa, at("220-linen"), "opt_size", "s260").id).toBe("260-linen");
    expect(valueOf(at("260-linen"), pickers(sofa)[1] as never)).toBe("linen");
  });

  it("moves to the first choice with the value when the other picks do not go with it", () => {
    expect(offered(sofa, at("220-boucle"), "opt_size", "s260")).toBe(false);
    expect(choose(sofa, at("220-boucle"), "opt_size", "s260").id).toBe("260-linen");
    expect(offered(sofa, at("220-velvet"), "opt_size", "s260")).toBe(true);
  });

  it("picks a size for a choice that has no fabric", () => {
    const bare = choice("220-bare", ["s220"], 60_000);
    const mixed = { ...sofa, variants: [...sofa.variants, bare] };
    expect(choose(mixed, bare, "opt_size", "s260").id).toBe("260-linen");
  });

  it("stays on the current choice for a value no choice has", () => {
    expect(choose(sofa, at("220-velvet"), "opt_fabric", "wool").id).toBe("220-velvet");
  });
});

describe("what the chosen one is like", () => {
  it("gives length, width and height as typed, fractions kept, and none unless all three are set", () => {
    expect(dimensions(at("260-velvet"))).toEqual([260.5, 95, 80]);
    expect(dimensions({ ...at("220-linen"), heightCm: null })).toBeNull();
  });

  it('says "Ready to ship" for a choice in stock, else the lead time, else nothing', () => {
    expect(making(sofa, { ...at("220-linen"), readyToShip: true })).toEqual({ ready: true });
    expect(making(sofa, at("220-linen"))).toEqual({ weeks: 6 });
    expect(making({ ...sofa, leadTimeWeeks: null }, at("220-linen"))).toBeNull();
  });

  it("shows the product's photos and the chosen fabric's own, in order; all when none fits", () => {
    // Picking linen puts its own photo first, so the large photo changes with the pick.
    expect(photosOf(sofa, at("220-linen")).map((p) => p.alt)).toEqual([
      "In linen",
      "Front",
      "Room",
    ]);
    expect(photosOf(sofa, at("220-velvet")).map((p) => p.alt)).toEqual(["Front", "Room"]);
    const onlyLinen = { ...sofa, photos: [sofa.photos[1] as CatalogueProduct["photos"][number]] };
    expect(photosOf(onlyLinen, at("220-velvet")).map((p) => p.alt)).toEqual(["In linen"]);
  });
});

// US4: the option that holds the sizes is told by the sizes, never by a name the owner may change
// or translate.
describe("the option that holds the sizes", () => {
  const option = (id: string, values: string[], shared = false) => ({
    id,
    title: id,
    shared,
    values: values.map((value, rank) => ({ id: value, value, rank })),
  });
  const firmness = option("firmness", ["soft", "firm"]);
  const sizes = option("sizes", ["160", "180"]);
  const bed = (values: string[], lengthCm: number, widthCm: number, heightCm: number) =>
    choice(values.join("-"), values, 1000, { lengthCm, widthCm, heightCm });
  const product = (change: Partial<CatalogueProduct>): CatalogueProduct => ({ ...sofa, ...change });
  const rule: SizeRule = {
    lengthCm: { min: 70, max: 300 },
    widthCm: { min: 70, max: 300 },
    heightCm: null,
  };

  it("is the product's only option of its own, and none with fabrics only", () => {
    expect(sizeOption(sofa)?.id).toBe("opt_size");
    expect(sizeOption(product({ options: [fabric] }))).toBeUndefined();
  });

  it("is the one with a size for each value, in any order of the options", () => {
    const beds = [
      bed(["160", "soft"], 200, 160, 25),
      bed(["180", "soft"], 200, 180, 25),
      bed(["160", "firm"], 200, 160, 25),
    ];
    for (const options of [
      [firmness, sizes],
      [sizes, firmness],
    ]) {
      const mattress = product({ options, variants: beds });
      expect(sizeOption(mattress)?.id).toBe("sizes");
      expect(pickers(mattress).map((o) => o.id)).toEqual(["sizes", "firmness"]);
    }
  });

  it("is not hidden by a new choice without measurements yet", () => {
    const unmeasured = {
      ...bed(["180", "firm"], 0, 0, 0),
      lengthCm: null,
      widthCm: null,
      heightCm: null,
    };
    const beds = [bed(["160", "soft"], 200, 160, 25), bed(["180", "soft"], 200, 180, 25)];
    const mattress = product({ options: [firmness, sizes], variants: [...beds, unmeasured] });
    expect(sizeOption(mattress)?.id).toBe("sizes");
    expect(sizeOption({ ...mattress, variants: [unmeasured] })).toBeUndefined();
  });

  it("looks only at the sides the product's rule uses: a firmer mattress may be thicker", () => {
    const beds = [
      bed(["160", "soft"], 200, 160, 25),
      bed(["180", "soft"], 200, 180, 25),
      bed(["160", "firm"], 200, 160, 28),
      bed(["180", "firm"], 200, 180, 28),
    ];
    const mattress = product({ options: [firmness, sizes], variants: beds });
    expect(sizeOption(mattress)).toBeUndefined();
    expect(sizeOption({ ...mattress, sizeRule: rule })?.id).toBe("sizes");
  });

  it("is offered with one size too on a product that takes custom sizes", () => {
    const one = product({
      options: [firmness, option("sizes", ["160"])],
      variants: [bed(["160", "soft"], 200, 160, 25), bed(["160", "firm"], 200, 160, 25)],
    });
    expect(pickers(one).map((o) => o.id)).toEqual(["firmness"]);
    expect(pickers({ ...one, sizeRule: rule }).map((o) => [o.id, o.values.length])).toEqual([
      ["sizes", 1],
      ["firmness", 2],
    ]);
  });
});
