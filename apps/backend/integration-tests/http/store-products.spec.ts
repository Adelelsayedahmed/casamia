import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { createTranslationsWorkflow } from "@medusajs/medusa/core-flows";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  ARABIC,
  defined,
  type HttpClient,
  openShop,
  productBody,
  type Shop,
  single,
} from "../helpers";

// T016: the Store API read of the catalogue snapshot (contracts/store-api.md, research R3), with
// the Casamia details (D7), photo descriptions (D8), tag kinds (D10), sizes kept as typed, stock,
// prices including VAT and sale price lists by their dates (data-model.md "Sale price").
jest.setTimeout(240_000);

/** The snapshot's fields (contracts/store-api.md); the custom size fields come with US4. */
const FIELDS = [
  "id,handle,title,material,description,created_at,thumbnail,metadata,collection_id",
  "*images,*categories,*tags,*options,*options.values",
  "*variants,*variants.options,*variants.images,+variants.inventory_quantity",
  "*variants.calculated_price",
  "product_detail.lead_time_weeks,product_detail.delivery_class,product_detail.care_notes",
].join(",");

interface StoreProduct {
  id: string;
  handle: string;
  title: string;
  material: string | null;
  description: string | null;
  images: { id: string; url: string; metadata: Record<string, unknown> | null }[];
  tags: { value: string; metadata: Record<string, unknown> | null }[];
  options: { title: string; values: { value: string }[] }[];
  variants: {
    title: string;
    length: number | null;
    width: number | null;
    height: number | null;
    inventory_quantity: number;
    options: { value: string }[];
    calculated_price: {
      calculated_amount: number;
      original_amount: number;
      is_calculated_price_tax_inclusive: boolean;
      calculated_price: { price_list_type: string | null };
    };
  }[];
  product_detail: { lead_time_weeks: number; delivery_class: string; care_notes: string } | null;
}

const DAY = 24 * 60 * 60 * 1000;

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let product: { id: string; variants: { id: string }[]; images: { id: string }[] };

    const read = async (locale?: string) => {
      const { data } = await api.get<{ products: StoreProduct[]; count: number }>(
        `/store/products?region_id=${shop.regionId}&limit=50&offset=0&order=id&fields=${FIELDS}`,
        shop.store(locale),
      );
      return data;
    };
    const nile = async (locale?: string) =>
      defined(
        (await read(locale)).products.find((p) => p.handle === "nile-sofa"),
        "the Nile sofa",
      );

    beforeEach(async () => {
      const container = getContainer();
      shop = await openShop(container, api);
      const tag = async (value: string, kind?: string) =>
        (
          await api.post<{ product_tag: { id: string } }>(
            "/admin/product-tags",
            { value, ...(kind === undefined ? {} : { metadata: { kind } }) },
            shop.admin,
          )
        ).data.product_tag.id;
      const tags = [
        await tag("Green", "colour"),
        await tag("Velvet", "material"),
        await tag("Sale"),
      ];

      const { data } = await api.post<{ product: typeof product }>(
        "/admin/products?fields=id,variants.id,images.id",
        productBody(shop, {
          handle: "nile-sofa",
          material: "Velvet and solid oak",
          description: "A deep three-seat sofa.",
          images: [
            { url: "http://localhost:9000/static/nile-front.jpg" },
            { url: "http://localhost:9000/static/nile-side.jpg" },
          ],
          tags: tags.map((id) => ({ id })),
          variants: [
            {
              title: "220 cm",
              options: { Size: "220 cm" },
              length: 220.5,
              width: 95,
              height: 80,
              prices: [{ currency_code: "egp", amount: 68_000 }],
            },
          ],
        }),
        shop.admin,
      );
      product = data.product;
      await api.post(
        `/admin/products/${product.id}/detail`,
        {
          lead_time_weeks: 6,
          delivery_class: "team",
          care_notes: "Vacuum the cushions weekly.",
        },
        shop.admin,
      );
      await api.post(
        `/admin/products/${product.id}/image-texts`,
        [
          {
            image_id: (product.images[0] as { id: string }).id,
            alt_en: "Green sofa, front",
            alt_ar: "كنبة خضراء من الأمام",
          },
        ],
        shop.admin,
      );
      await api.post(
        "/admin/products",
        productBody(shop, { title: "Draft sofa", handle: "draft-sofa", status: "draft" }),
        shop.admin,
      );
    });

    it("returns the snapshot fields of published products only", async () => {
      const { products, count } = await read();
      expect(count).toBe(1);
      const sofa = single(products);
      expect(sofa).toMatchObject({
        handle: "nile-sofa",
        title: "Nile sofa",
        material: "Velvet and solid oak",
        description: "A deep three-seat sofa.",
        product_detail: {
          lead_time_weeks: 6,
          delivery_class: "team",
          care_notes: "Vacuum the cushions weekly.",
        },
      });
      expect(sofa.images.map((i) => i.metadata)).toEqual(
        expect.arrayContaining([{ alt_en: "Green sofa, front", alt_ar: "كنبة خضراء من الأمام" }]),
      );
      expect(sofa.tags.map((t) => [t.value, t.metadata?.kind]).sort()).toEqual([
        ["Green", "colour"],
        ["Sale", undefined],
        ["Velvet", "material"],
      ]);
      const variant = single(sofa.variants);
      expect([variant.length, variant.width, variant.height]).toEqual([220.5, 95, 80]);
      expect(variant.inventory_quantity).toBe(0);
      expect(variant.calculated_price).toMatchObject({
        calculated_amount: 68_000,
        is_calculated_price_tax_inclusive: true,
      });
    });

    it("keeps a tag's other metadata when the shop filter panel changes its kind", async () => {
      const { data } = await api.post<{ product_tag: { id: string } }>(
        "/admin/product-tags",
        { value: "Beige", metadata: { kind: "colour", note: "kept" } },
        shop.admin,
      );
      const save = async (kind: string) =>
        (
          await api.post<{ product_tag: { metadata: Record<string, unknown> } }>(
            `/admin/product-tags/${data.product_tag.id}`,
            { metadata: { kind } },
            shop.admin,
          )
        ).data.product_tag.metadata;
      expect(await save("material")).toEqual({ kind: "material", note: "kept" });
      expect(await save("")).toEqual({ note: "kept" });
    });

    it("counts the stock at the Workshop", async () => {
      const container = getContainer();
      const [location] = await container.resolve(Modules.STOCK_LOCATION).listStockLocations({});
      const { data } = await api.get<{
        variant: { inventory_items: { inventory_item_id: string }[] };
      }>(
        `/admin/products/${product.id}/variants/${(product.variants[0] as { id: string }).id}?fields=*inventory_items`,
        shop.admin,
      );
      const itemId = single(data.variant.inventory_items).inventory_item_id;
      await api.post(
        `/admin/inventory-items/${itemId}/location-levels`,
        { location_id: defined(location, "the Workshop").id, stocked_quantity: 2 },
        shop.admin,
      );
      expect(single((await nile()).variants).inventory_quantity).toBe(2);
    });

    it("answers in Arabic where there is a translation and in English elsewhere", async () => {
      const container = getContainer();
      const { data } = await api.get<{ product: { product_detail: { id: string } } }>(
        `/admin/products/${product.id}?fields=id,product_detail.id`,
        shop.admin,
      );
      const [option] = await container
        .resolve(Modules.PRODUCT)
        .listProductOptions({ title: "Size" }, { relations: ["values"] });
      const size = defined(option?.values[0], "the size 220 cm");
      await createTranslationsWorkflow(container).run({
        input: {
          translations: [
            {
              reference: "product",
              reference_id: product.id,
              locale_code: ARABIC,
              translations: { title: "كنبة النيل", material: "قطيفة وبلوط" },
            },
            {
              reference: "product_detail",
              reference_id: data.product.product_detail.id,
              locale_code: ARABIC,
              translations: { care_notes: "تُنظف الوسائد بالمكنسة أسبوعيًا." },
            },
            {
              reference: "product_option_value",
              reference_id: size.id,
              locale_code: ARABIC,
              translations: { value: "٢٢٠ سم" },
            },
          ],
        },
      });

      const sofa = await nile(ARABIC);
      expect(sofa).toMatchObject({
        title: "كنبة النيل",
        material: "قطيفة وبلوط",
        description: "A deep three-seat sofa.",
        product_detail: { care_notes: "تُنظف الوسائد بالمكنسة أسبوعيًا." },
      });
      expect(single(sofa.options).values.map((v) => v.value)).toEqual(["٢٢٠ سم"]);
      expect((await nile("en-US")).title).toBe("Nile sofa");
    });

    describe("a sale price list", () => {
      const sale = (amount: number, dates: { starts_at?: string; ends_at?: string }) =>
        api.post(
          "/admin/price-lists",
          {
            title: `Sale ${String(amount)}`,
            description: "Winter sale",
            type: "sale",
            status: "active",
            ...dates,
            prices: [
              {
                currency_code: "egp",
                amount,
                variant_id: (product.variants[0] as { id: string }).id,
              },
            ],
          },
          shop.admin,
        );

      it("leaves the regular price before it starts and after it ends", async () => {
        const now = Date.now();
        await sale(60_000, { starts_at: new Date(now + DAY).toISOString() });
        await sale(55_000, {
          starts_at: new Date(now - 3 * DAY).toISOString(),
          ends_at: new Date(now - DAY).toISOString(),
        });
        const price = single((await nile()).variants).calculated_price;
        expect(price.calculated_amount).toBe(68_000);
        expect(price.calculated_price.price_list_type).toBeNull();
      });

      it("gives the sale price while it is on, with the regular price beside it", async () => {
        await sale(57_800, { starts_at: new Date(Date.now() - DAY).toISOString() });
        const price = single((await nile()).variants).calculated_price;
        expect(price).toMatchObject({
          calculated_amount: 57_800,
          original_amount: 68_000,
          is_calculated_price_tax_inclusive: true,
          calculated_price: { price_list_type: "sale" },
        });
      });
    });
  },
});
