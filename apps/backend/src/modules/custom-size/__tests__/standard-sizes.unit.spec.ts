import { describe, expect, it } from "@jest/globals";
import {
  type Choice,
  type SizedProduct,
  standardSizes,
  whyNot,
  withSizes,
} from "../standard-sizes";

// T075, T078, contracts/pricing.md rule 8, data-model.md "Validation rules".
const SOFA = { name: "Sofa", measure: "volume" } as const;
const MATTRESS = { name: "Mattress", measure: "area" } as const;

/** A choice by its values, e.g. "220 / velvet", its sides and its price. */
const choice = (
  title: string,
  [lengthCm, widthCm, heightCm]: (number | null)[],
  priceEgp: number | null = 1000,
): Choice => {
  const [first, second] = title.split(" / ");
  return {
    id: title,
    title,
    lengthCm: lengthCm ?? null,
    widthCm: widthCm ?? null,
    heightCm: heightCm ?? null,
    priceEgp,
    values: { first: first as string, ...(second === undefined ? {} : { second }) },
  };
};
const product = (
  choices: Choice[],
  { second = "shared" }: { second?: "shared" | "own" } = {},
): SizedProduct => ({
  options: [
    { id: "first", shared: false },
    ...(choices.some((c) => "second" in c.values)
      ? [{ id: "second", shared: second === "shared" }]
      : []),
  ],
  choices,
});
const titles = (p: SizedProduct, title: string, measure: "area" | "volume") =>
  standardSizes(p, p.choices.find((c) => c.title === title) as Choice, measure).map((c) => c.title);

const fabrics = product([
  choice("220 / velvet", [220, 95, 80]),
  choice("260 / velvet", [260, 95, 80]),
  choice("220 / linen", [220, 95, 80]),
]);

describe("the standard sizes a custom size is priced from", () => {
  it("are those in the same fabric", () => {
    expect(titles(fabrics, "220 / velvet", "volume")).toEqual(["220 / velvet", "260 / velvet"]);
    expect(titles(fabrics, "220 / linen", "volume")).toEqual(["220 / linen"]);
  });

  it("are those with the same firmness, the product's own option beside its sizes", () => {
    const firm = product(
      [
        choice("160 / soft", [200, 160, 25]),
        choice("180 / soft", [200, 180, 25]),
        choice("160 / firm", [200, 160, 28]), // thicker, which the area does not see
        choice("180 / firm", [200, 180, 28]),
      ],
      { second: "own" },
    );
    expect(titles(firm, "160 / firm", "area")).toEqual(["160 / firm", "180 / firm"]);
  });

  it("with one size, are the choice itself: every option has to match", () => {
    const one = product(
      [choice("160 / soft", [200, 160, 25]), choice("160 / firm", [200, 160, 25])],
      { second: "own" },
    );
    expect(titles(one, "160 / soft", "area")).toEqual(["160 / soft"]);
    expect(titles(product([choice("160", [200, 160, 25])]), "160", "area")).toEqual(["160"]);
  });

  it("do not take a fabric for a size, even with one size in each fabric", () => {
    const odd = product([
      choice("220 / velvet", [220, 95, 80]),
      choice("260 / linen", [260, 95, 80]),
    ]);
    expect(titles(odd, "220 / velvet", "volume")).toEqual(["220 / velvet"]);
  });
});

describe("whether a product can take a rule", () => {
  it("can, with every side on every size", () => {
    expect(whyNot(fabrics, SOFA)).toBeNull();
    expect(whyNot(product([choice("160", [200, 160, null])]), MATTRESS)).toBeNull();
  });

  it("cannot without a side the rule needs, and names the sizes", () => {
    const p = product([
      choice("220 / velvet", [220, 95, null]),
      choice("260 / velvet", [260, 95, 80]),
      choice("220 / linen", [220, 95, 0]),
    ]);
    expect(whyNot(p, SOFA)).toBe(
      'The Sofa rule needs a height on every size. Missing on "220 / velvet" and "220 / linen".',
    );
    expect(whyNot(p, MATTRESS)).toBeNull(); // the area needs no height
  });

  it("names the sizes for each missing side", () => {
    expect(whyNot(product([choice("One size", [null, 95, null])]), SOFA)).toBe(
      'The Sofa rule needs a length on every size. Missing on "One size". ' +
        'The Sofa rule needs a height on every size. Missing on "One size".',
    );
  });

  it("cannot when one size has two measurements, as after a slip of the finger", () => {
    const p = product([
      choice("260 / velvet", [260, 95, 80]),
      choice("220 / velvet", [220, 95, 80]),
      choice("220 / boucle", [220, 95, 80]),
      choice("220 / linen", [220, 95, 8]),
    ]);
    expect(whyNot(p, SOFA)).toBe(
      "Each size needs the same measurements in every choice. " +
        'Now: 260×95×80 on "260 / velvet"; 220×95×80 on "220 / velvet" and "220 / boucle"; ' +
        '220×95×8 on "220 / linen".',
    );
  });

  it("says the same for a product with only fabrics whose measurements differ", () => {
    const p: SizedProduct = {
      options: [{ id: "first", shared: true }],
      choices: [choice("velvet", [220, 95, 80]), choice("linen", [230, 95, 80])],
    };
    expect(whyNot(p, SOFA)).toBe(
      "Each size needs the same measurements in every choice. " +
        'Now: 220×95×80 on "velvet"; 230×95×80 on "linen".',
    );
  });

  it("cannot when two sizes measure the same at different prices", () => {
    const p = product([
      choice("160 × 200 / soft", [200, 160, 25], 20_000),
      choice("120 × 200 / soft", [200, 120, 25], 15_000),
      choice("200 × 160 / soft", [160, 200, 25], 21_000),
    ]);
    expect(whyNot(p, MATTRESS)).toBe(
      '"160 × 200 / soft" and "200 × 160 / soft" measure the same but have different prices.',
    );
  });

  it("can while one of them has no price yet, and with no sizes to check at all", () => {
    const p = product([
      choice("160 × 200", [200, 160, 25], 20_000),
      choice("200 × 160", [160, 200, 25], null),
    ]);
    expect(whyNot(p, MATTRESS)).toBeNull();
    expect(
      whyNot(
        product([choice("200 × 160", [160, 200, 25], null), ...p.choices.slice(0, 1)]),
        MATTRESS,
      ),
    ).toBeNull();
    expect(whyNot({ options: [], choices: [] }, SOFA)).toBeNull();
  });

  it("can when they have one price, or differ in fabric", () => {
    expect(
      whyNot(
        product([
          choice("160 × 200", [200, 160, 25], 20_000),
          choice("200 × 160", [160, 200, 25], 20_000),
        ]),
        MATTRESS,
      ),
    ).toBeNull();
    expect(
      whyNot(
        product([
          choice("220 / velvet", [220, 95, 80], 75_000),
          choice("220 / linen", [220, 95, 80], 68_000),
        ]),
        SOFA,
      ),
    ).toBeNull();
  });
});

describe("the choices with sizes typed in", () => {
  it("are those with any side the rule uses", () => {
    const choices = [
      choice("220", [220, 95, 80]),
      choice("half", [null, null, 80]),
      choice("new", [null, null, null]),
      choice("zero", [0, 0, 0]),
    ];
    expect(withSizes(choices, "volume").map((c) => c.title)).toEqual(["220", "half"]);
    expect(withSizes(choices, "area").map((c) => c.title)).toEqual(["220"]);
  });
});
