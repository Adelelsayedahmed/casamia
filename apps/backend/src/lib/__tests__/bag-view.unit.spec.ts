import { describe, expect, it } from "@jest/globals";
import type { CartRecord, ItemRecord } from "../../workflows/bag-check/facts";
import { bagView, type ViewPiece } from "../bag-view";

// The bag's answer from its lines and products (contracts/store-api.md `BagView`): the parts the
// HTTP tests (store-bag-check.spec.ts) do not reach with real products.
const item = (changes: Partial<ItemRecord> = {}): ItemRecord => ({
  id: "cali_1",
  title: "220 cm / Moss",
  variant_id: "variant_moss",
  product_id: "prod_sofa",
  product_title: "Nile sofa",
  product_handle: "nile-sofa",
  thumbnail: "https://files.example.test/nile.jpg",
  quantity: 1,
  unit_price: 68_000,
  metadata: { price_when_added: 68_000 },
  created_at: "2026-12-20T10:00:00.000Z",
  ...changes,
});
const cart = (items: ItemRecord[]): CartRecord => ({
  id: "cart_1",
  region_id: "reg_egypt",
  currency_code: "egp",
  sales_channel_id: "sc_web",
  email: null,
  completed_at: null,
  items,
  shipping_address: null,
  shipping_methods: [],
  promotions: [],
  metadata: null,
});
const open = { unavailable: null, madeToOrder: false, leadTimeWeeks: null };

/** A sofa in sizes of its own and the fabric library's shared option (D9), listed first. */
const sofa: ViewPiece = {
  id: "prod_sofa",
  title: "Nile sofa",
  status: "published",
  handle: "nile-sofa",
  thumbnail: null,
  images: [],
  options: [
    { id: "opt_fabric", title: "Fabric", is_exclusive: false },
    { id: "opt_size", title: "Size", is_exclusive: true },
  ],
  variants: [
    {
      id: "variant_moss",
      title: "220 cm / Moss",
      length: 220,
      width: 95,
      height: 80,
      images: [],
      options: [
        { id: "optval_moss", option_id: "opt_fabric", value: "Moss" },
        { id: "optval_220", option_id: "opt_size", value: "220 cm" },
      ],
    },
  ],
};

describe("bagView", () => {
  it("puts the shared option (fabrics) after the product's own", () => {
    const view = bagView(cart([item()]), new Map([[sofa.id, sofa]]), { cali_1: open }, []);
    expect(view.lines[0]?.options).toEqual([
      { name: "Size", value: "220 cm" },
      { name: "Fabric", value: "Moss" },
    ]);
  });

  it("shows no photo for a deleted product whose line kept none", () => {
    const view = bagView(
      cart([item({ thumbnail: null })]),
      new Map(),
      {
        cali_1: { unavailable: "hidden", madeToOrder: false, leadTimeWeeks: null },
      },
      [],
    );
    expect(view.lines[0]).toMatchObject({ thumbnail: null, options: [], title: "Nile sofa" });
  });

  it("lists the lines in the order they were added", () => {
    const view = bagView(
      cart([
        item({ id: "cali_late", created_at: new Date("2026-12-20T11:00:00Z") }),
        item({ id: "cali_early", created_at: new Date("2026-12-20T09:00:00Z") }),
      ]),
      new Map([[sofa.id, sofa]]),
      { cali_late: open, cali_early: open },
      [],
    );
    expect(view.lines.map((line) => line.id)).toEqual(["cali_early", "cali_late"]);
  });

  it("has no address until a governorate is saved, though Medusa gives a new bag the country", () => {
    const country = { ...cart([item()]), shipping_address: { country_code: "eg", metadata: null } };
    const fresh = bagView(country, new Map([[sofa.id, sofa]]), { cali_1: open }, []);
    expect(fresh.address).toBeNull();
    const saved = bagView(
      { ...country, shipping_address: { country_code: "eg", province: "eg-alx", metadata: null } },
      new Map([[sofa.id, sofa]]),
      { cali_1: open },
      [],
    );
    expect(saved.address).toMatchObject({ governorate: "eg-alx", city: "", building: "" });
  });

  // Feature 004 (FR-005): back at checkout after a payment that didn't go through, or on any
  // return, a guest finds the name and mobile checkout saved, not only the email and address.
  it("gives back the name and mobile checkout saved on the bag, or null for none", () => {
    const view = (shipping_address: Record<string, unknown> | null) =>
      bagView(
        { ...cart([item()]), shipping_address },
        new Map([[sofa.id, sofa]]),
        { cali_1: open },
        [],
      );
    const saved = view({ first_name: " Mona Hassan ", phone: "+201012345678", metadata: null });
    expect([saved.name, saved.mobile]).toEqual(["Mona Hassan", "+201012345678"]);
    const empty = view({ first_name: "  ", phone: "", metadata: null });
    expect([empty.name, empty.mobile]).toEqual([null, null]);
    const none = view(null);
    expect([none.name, none.mobile]).toEqual([null, null]);
  });
});
