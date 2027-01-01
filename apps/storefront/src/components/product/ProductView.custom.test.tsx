import { act, fireEvent, screen, within } from "@testing-library/react";
import { SearchParamsContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Locale } from "@/i18n/locales";
import type { CustomSize, SizeRule } from "@/lib/catalog/custom-size";
import type { CatalogueProduct } from "@/lib/catalog/snapshot";
import { prefersReducedMotion, renderIn } from "@/test/intl";
import { sofaPiece, storeFabrics } from "@/test/products";
import { ProductView, REST_MS } from "./ProductView";

// T083, FR-019 to FR-023: a custom size on the product page, from the sizes row to the price, the
// address and WhatsApp. The site's price address is played by a stand-in; the page's own address
// is followed as Next.js does.
const SOFA: SizeRule = {
  lengthCm: { min: 130, max: 320 },
  widthCm: { min: 75, max: 120 },
  heightCm: { min: 65, max: 100 },
};
const MATTRESS: SizeRule = {
  lengthCm: { min: 70, max: 300 },
  widthCm: { min: 70, max: 300 },
  heightCm: null,
};

type Question = CustomSize & { choiceId: string };
let questions: Question[] = [];
let answer: (question: Question) => unknown = () => ({ status: "priced", amount: 83_279 });
let address = "";
let follow: (search: string) => void = () => undefined;
let written = 0;

beforeEach(() => {
  questions = [];
  written = 0;
  answer = () => ({ status: "priced", amount: 83_279 });
  vi.useFakeTimers();
  prefersReducedMotion(false);
  vi.stubGlobal("fetch", ((_, init) => {
    const question = JSON.parse(init?.body as string) as Question;
    questions.push(question);
    return Promise.resolve(Response.json(answer(question)));
  }) satisfies typeof fetch);
  vi.spyOn(window.history, "replaceState").mockImplementation((_, __, url) => {
    written++;
    address = String(url);
    follow(address);
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const settle = (ms = 1000) => act(() => vi.advanceTimersByTimeAsync(ms));

async function open(
  search = "",
  {
    locale = "en",
    rule = SOFA,
    whatsApp = "201234567890",
    change = {},
  }: {
    locale?: Locale;
    rule?: SizeRule | null;
    whatsApp?: string;
    change?: Partial<CatalogueProduct>;
  } = {},
) {
  address = search;
  const product = sofaPiece(locale, { sizeRule: rule, ...change });
  function Page() {
    const [at, setAt] = useState(search);
    follow = setAt;
    return (
      <SearchParamsContext.Provider value={new URLSearchParams(at)}>
        <ProductView
          product={product}
          fabrics={storeFabrics(locale)}
          path={[]}
          swatches={false}
          whatsApp={whatsApp}
        />
      </SearchParamsContext.Provider>
    );
  }
  renderIn(locale, <Page />);
  await settle();
}

const price = () =>
  document.querySelector("[aria-live=polite][aria-busy]")?.textContent ??
  screen.getByText("VAT included").parentElement?.textContent;
const sizes = () => screen.getAllByRole("group")[0] as HTMLElement;
const row = (name: string) =>
  screen.getAllByRole("term").find((dt) => dt.textContent === name)?.nextElementSibling
    ?.textContent;
const pick = (name: string) => {
  fireEvent.click(screen.getByRole("radio", { name }));
};
const slide = (name: string, value: number) => {
  fireEvent.change(screen.getByRole("slider", { name }), { target: { value: String(value) } });
};
const checked = () =>
  screen
    .getAllByRole<HTMLInputElement>("radio")
    .filter((r) => r.checked)
    .map((r) => r.closest("label")?.textContent);

describe("opening a custom size", () => {
  it("offers it only on a product with a rule", async () => {
    await open("", { rule: null });
    expect(screen.queryByRole("radio", { name: "Custom size" })).toBeNull();
    expect(questions).toEqual([]);
  });

  it("starts from the size the customer was on, at its price, and puts it in the address", async () => {
    answer = () => ({ status: "priced", amount: 60_000 });
    await open("?v=variant_220_velvet");
    expect(price()).toBe("EGP 60,000 VAT included");
    pick("Custom size");
    // 220.5 cm starts at 221: a custom size is in whole cm, so its price is asked for.
    expect(address).toBe("?v=variant_220_velvet&l=221&w=95&h=80");
    expect(checked()).toEqual(["Custom size", "Velvet"]);
    expect(within(sizes()).getByText("221 × 95 × 80 cm")).toBeTruthy();
    expect(price()).toBe("Working out the price… VAT included");
    await settle();
    expect(price()).toBe("EGP 60,000 VAT included");
    expect(questions).toEqual([
      expect.objectContaining({ choiceId: "variant_220_velvet", lengthCm: 221 }),
    ]);
  });

  it("keeps the standard size's price in place while it is asked for", async () => {
    await open("?v=variant_260_velvet");
    pick("Custom size");
    expect(price()).toBe("EGP 71,000 VAT included");
    expect(document.querySelector("[aria-busy=true]")).not.toBeNull();
  });

  it("goes back to a standard size, its price and an address without the size", async () => {
    await open("?v=variant_260_velvet&l=242&w=100&h=85");
    expect(price()).toBe("EGP 83,279 VAT included");
    pick("260 cm");
    expect(address).toBe("?v=variant_260_velvet");
    expect(price()).toBe("EGP 71,000 VAT included");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(checked()).toEqual(["260 cm", "Velvet"]);
  });
});

describe("setting the size", () => {
  it("follows the sliders at once; the address once they rest", async () => {
    await open("?v=variant_260_velvet&l=242&w=100&h=85");
    slide("Length", 250);
    slide("Length", 251);
    expect(within(sizes()).getByText("251 × 100 × 85 cm")).toBeTruthy();
    expect(row("Dimensions")).toBe("251 × 100 × 85 cm");
    expect(address).toBe("?v=variant_260_velvet&l=242&w=100&h=85");
    await settle(REST_MS + 100);
    expect(address).toBe("?v=variant_260_velvet&l=251&w=100&h=85");
    expect(written).toBe(1);
    slide("Height", 90);
    expect(within(sizes()).getByText("251 × 100 × 90 cm")).toBeTruthy();
    await settle();
    expect(address).toBe("?v=variant_260_velvet&l=251&w=100&h=90");
    expect(questions.at(-1)).toMatchObject({ lengthCm: 251, widthCm: 100, heightCm: 90 });
  });

  it("keeps the size in another fabric, priced anew", async () => {
    answer = ({ choiceId }) => ({
      status: "priced",
      amount: choiceId === "variant_260_boucle" ? 90_000 : 83_279,
    });
    await open("?v=variant_260_velvet&l=242&w=100&h=85");
    pick("Bouclé");
    expect(address).toBe("?v=variant_260_boucle&l=242&w=100&h=85");
    expect(checked()).toEqual(["Custom size", "Bouclé"]);
    await settle();
    expect(price()).toBe("EGP 90,000 VAT included");
  });

  it("keeps the size with another firmness, the product's own option beside its sizes", async () => {
    const { options, variants } = sofaPiece("en");
    // The same choices, with Velvet, Linen and Bouclé as an option of the product's own.
    const own = options.map((option) => ({ ...option, shared: false }));
    await open("?v=variant_260_velvet&l=242&w=100&h=85", { change: { options: own, variants } });
    pick("Bouclé");
    expect(address).toBe("?v=variant_260_boucle&l=242&w=100&h=85");
    pick("220.5 cm");
    expect(address).toBe("?v=variant_220_boucle");
  });

  it("goes back to the one standard size of a piece with fabrics only", async () => {
    const { options, variants } = sofaPiece("en");
    await open("?v=variant_220_velvet&l=242&w=100&h=85", {
      change: {
        options: options.filter((option) => option.shared),
        variants: variants.filter((variant) => variant.lengthCm === 220.5),
      },
    });
    pick("220.5 × 95 × 80 cm");
    expect(address).toBe("?v=variant_220_velvet");
  });

  it("follows a step back to another size", async () => {
    await open("?v=variant_260_velvet&l=242&w=100&h=85");
    act(() => {
      follow("?v=variant_260_velvet&l=300&w=100&h=85");
    });
    expect(within(sizes()).getByText("300 × 100 × 85 cm")).toBeTruthy();
    act(() => {
      follow("?v=variant_260_velvet");
    });
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("is made to order, also when the standard size is in stock", async () => {
    await open(); // the linen one is ready to ship
    expect(row("Making")).toBe("Ready to ship");
    expect(row("Returns")).toBe("Within 14 days, unused Returns policy");
    pick("Custom size");
    expect(row("Making")).toBe("Made to order in 6 weeks");
    expect(row("Returns")).toBe("Made for you: only if something is wrong with it Returns policy");
  });

  it("keeps a mattress's own height, and leaves it out when nobody has typed it", async () => {
    await open("?v=variant_260_velvet&l=195&w=130", { rule: MATTRESS });
    expect(within(sizes()).getByText("130 × 195 cm")).toBeTruthy(); // as its sizes are named
    expect(row("Dimensions")).toBe("195 × 130 × 80 cm");
    expect(questions[0]).toMatchObject({ lengthCm: 195, widthCm: 130, heightCm: null });
  });

  it("shows two measurements for a mattress without a height", async () => {
    const [first] = sofaPiece("en").variants as [CatalogueProduct["variants"][number]];
    await open("?l=195&w=130", {
      rule: MATTRESS,
      change: { variants: [{ ...first, heightCm: null }] },
    });
    expect(row("Dimensions")).toBe("195 × 130 cm");
  });
});

describe("a size without a price", () => {
  it.each([
    [
      "en",
      "variant_260_velvet",
      "Ask on WhatsApp",
      "Hello, I'd like a price for the Delta sofa, 340 × 100 × 85 cm, in Velvet.",
    ],
    [
      "ar",
      "variant_260_velvet",
      "اسأل على واتساب",
      "مرحبًا، أريد سعر كنبة الدلتا بمقاس 340 × 100 × 85 سم، قطيفة.",
    ],
  ] as const)(
    "beyond the limits offers WhatsApp in place of Add to bag (%s)",
    async (locale, v, name, text) => {
      answer = () => ({ status: "outside_limits" });
      await open(`?v=${v}&l=340&w=100&h=85`, { locale });
      const links = screen
        .getAllByRole("link")
        .filter((a) => a.getAttribute("href")?.includes("wa.me"));
      expect(links.map((a) => a.textContent)).toEqual([name]); // the button, not the line as well
      expect(links[0]?.getAttribute("href")).toBe(
        `https://wa.me/201234567890?text=${encodeURIComponent(text)}`,
      );
      expect(screen.queryByRole("button", { name: "Add to bag" })).toBeNull();
      expect(price()).not.toMatch(/\d/);
    },
  );

  it("leaves the fabric out of the message for a piece without fabrics", async () => {
    const { options, variants } = sofaPiece("en");
    await open("?v=variant_260_velvet&l=320&w=100&h=85", {
      change: { options: options.filter((option) => !option.shared), variants },
    });
    const line = screen.getByRole("link", { name: "Ask us on WhatsApp" }); // at the slider's end
    expect(decodeURIComponent(line.getAttribute("href") ?? "")).toContain(
      "for the Delta sofa, 320 × 100 × 85 cm.",
    );
  });

  it("keeps Add to bag when the shop has no WhatsApp number", async () => {
    answer = () => ({ status: "outside_limits" });
    await open("?l=340&w=100&h=85", { whatsApp: "" });
    expect(price()).toBe("We'll price this size for you");
    expect(screen.getByRole("button", { name: "Add to bag" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /WhatsApp/ })).toBeNull();
  });

  it("says when the price cannot be shown, and shows it once it can", async () => {
    answer = () => ({ status: "failed" });
    await open("?l=242&w=100&h=85");
    expect(price()).toBe("The price can't be shown right now. Try again");
    answer = () => ({ status: "priced", amount: 83_279 });
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await settle();
    expect(price()).toBe("EGP 83,279 VAT included");
  });

  it("goes back to the standard sizes when the product takes no custom sizes any more", async () => {
    answer = () => ({ status: "no_rule" });
    await open("?v=variant_260_velvet&l=242&w=100&h=85");
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.queryByRole("radio", { name: "Custom size" })).toBeNull();
    expect(price()).toBe("EGP 71,000 VAT included");
    expect(row("Dimensions")).toBe("260 × 95 × 80 cm");
  });
});
