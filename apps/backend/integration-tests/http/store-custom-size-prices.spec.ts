import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  type HttpClient,
  openShop,
  refusal,
  ruleIds,
  type Shop,
  type SizedProductAnswer,
  type SizeRow,
  SOFA_RULE,
  statusOf,
} from "../helpers";

// T079: POST /store/custom-size-prices (contracts/store-api.md): every worked example of
// contracts/pricing.md through the real route, the sale's prices, and what it refuses.
jest.setTimeout(240_000);

const PATH = "/store/custom-size-prices";
const size = (name: string, [length, width, height]: number[], price: number): SizeRow => ({
  options: { Size: name },
  sides: {
    ...(length === undefined ? {} : { length }),
    ...(width === undefined ? {} : { width }),
    ...(height === undefined ? {} : { height }),
  },
  price,
});
const in_ = (cover: string, row: SizeRow): SizeRow => ({
  ...row,
  options: { ...row.options, Cover: cover },
});

const S220 = size("220 cm", [220, 95, 80], 68_000);
const S260 = size("260 cm", [260, 95, 80], 80_000);
const MATTRESSES = [
  size("120 × 200", [200, 120, 25], 15_000),
  size("150 × 190", [190, 150, 25], 17_500),
  size("160 × 200", [200, 160, 25], 20_000),
  size("180 × 200", [200, 180, 25], 24_000),
];

const priced = (amount: number) => ({
  status: "priced",
  amount,
  currency_code: "egp",
  tax_inclusive: true,
});

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let rules: Record<string, string> = {};

    const withRule = async (
      rule: "Sofa" | "Mattress",
      rows: SizeRow[],
      changes: Record<string, unknown> = {},
    ) => {
      const product = await addSized(api, shop, `A ${rule.toLowerCase()}`, rows, changes);
      await api.post(
        `/admin/products/${product.id}/custom-size-rule`,
        { rule_id: rules[rule] },
        shop.admin,
      );
      return product;
    };
    const ask = (
      product: SizedProductAnswer,
      [length_cm, width_cm, height_cm]: number[],
      variant = Object.values(product.variants)[0],
    ) =>
      api.post(
        PATH,
        {
          product_id: product.id,
          variant_id: variant,
          length_cm,
          width_cm,
          ...(height_cm === undefined ? {} : { height_cm }),
        },
        shop.store(),
      );
    const price = async (...args: Parameters<typeof ask>) => (await ask(...args)).data;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      rules = await ruleIds(api, shop);
    });

    it("prices a sofa as in the worked examples", async () => {
      const two = await withRule("Sofa", [S220, S260]);
      expect(await price(two, [240, 95, 80])).toEqual(priced(74_000));
      expect(await price(two, [240, 95, 80], two.variants["260 cm"])).toEqual(priced(74_000));
      const one = await withRule("Sofa", [S220], { handle: "one" });
      expect(await price(one, [242, 95, 80])).toEqual(priced(74_800));
      expect(await price(one, [242, 100, 85])).toEqual(priced(83_658));
      expect(await price(one, [200, 95, 80])).toEqual(priced(68_000));
      expect(await price(one, [129, 95, 80])).toEqual({ status: "outside_limits" });
      const fraction = await withRule("Sofa", [size("220.5", [220.5, 95, 80], 68_000), S260], {
        handle: "fraction",
      });
      expect(await price(fraction, [240, 95, 80])).toEqual(priced(73_924));
    });

    it("prices a velvet sofa from the velvet sizes only (FR-024)", async () => {
      const sofa = await withRule("Sofa", [
        in_("Velvet", { ...S220, price: 75_000 }),
        in_("Velvet", { ...S260, price: 87_500 }),
        in_("Linen", S220),
      ]);
      const at = (title: string) => price(sofa, [240, 95, 80], sofa.variants[title]);
      expect(await at("220 cm / Velvet")).toEqual(priced(81_250));
      expect(await at("260 cm / Velvet")).toEqual(priced(81_250));
      expect(await at("220 cm / Linen")).toEqual(priced(74_182)); // 68,000 × 240 ÷ 220
    });

    it("prices a mattress as in the worked examples, with or without a height", async () => {
      const mattress = await withRule("Mattress", MATTRESSES);
      expect(await price(mattress, [200, 170])).toEqual(priced(24_000));
      expect(await price(mattress, [210, 200])).toEqual(priced(28_000));
      expect(await price(mattress, [195, 130])).toEqual(priced(17_500));
      expect(await price(mattress, [195, 130, 25])).toEqual(priced(17_500));
      expect(await price(mattress, [300, 70])).toMatchObject({ status: "priced" });
      for (const outside of [
        [200, 69],
        [200, 301],
        [0, 160],
        [-200, 160],
      ]) {
        expect(await price(mattress, outside)).toEqual({ status: "outside_limits" });
      }
    });

    it("uses the sale prices while the sale is on (FR-018), and is never cached", async () => {
      const sofa = await withRule("Sofa", [S220, S260]);
      const sale = await api.post<{ price_list: { id: string } }>(
        "/admin/price-lists",
        {
          title: "Winter sale",
          description: "",
          type: "sale",
          status: "active",
          prices: [
            { variant_id: sofa.variants["220 cm"], currency_code: "egp", amount: 60_000 },
            { variant_id: sofa.variants["260 cm"], currency_code: "egp", amount: 70_000 },
          ],
        },
        shop.admin,
      );
      const answer = (await ask(sofa, [240, 95, 80])) as {
        data: unknown;
        headers?: Record<string, string>;
      };
      expect(answer.data).toEqual(priced(65_000));
      expect(answer.headers?.["cache-control"]).toBe("no-store");
      await api.post(
        `/admin/price-lists/${sale.data.price_list.id}`,
        { status: "draft" },
        shop.admin,
      );
      expect(await price(sofa, [240, 95, 80])).toEqual(priced(74_000));
    });

    it("keeps every price while a new fabric still has no measurements", async () => {
      // Medusa's form for a new choice has none; the owner types them afterwards.
      const sofa = await withRule("Sofa", [
        in_("Velvet", { ...S220, price: 75_000 }),
        in_("Velvet", { ...S260, price: 87_500 }),
        in_("Wool", S260),
      ]);
      const before = await price(sofa, [240, 95, 80], sofa.variants["220 cm / Velvet"]);
      expect(before).toEqual(priced(81_250));
      const { data } = await api.post<{ product: { variants: { id: string; title: string }[] } }>(
        `/admin/products/${sofa.id}/variants`,
        {
          title: "220 cm / Wool",
          options: { Size: "220 cm", Cover: "Wool" },
          prices: [{ currency_code: "egp", amount: 70_000 }],
        },
        shop.admin,
      );
      expect(await price(sofa, [240, 95, 80], sofa.variants["220 cm / Velvet"])).toEqual(before);
      // The new choice itself is priced from the wool size that has measurements.
      const wool = data.product.variants.find((v) => v.title === "220 cm / Wool")?.id ?? "";
      expect(await price(sofa, [240, 95, 80], wool)).toEqual(priced(80_000));
      await api.post(
        `/admin/products/${sofa.id}/variants/${wool}`,
        { length: 220, width: 95, height: 80 },
        shop.admin,
      );
      expect(await price(sofa, [240, 95, 80], wool)).toEqual(priced(75_000)); // half way
    });

    it("uses a new size once its sides are typed in, and follows a changed rule", async () => {
      const sofa = await withRule("Sofa", [S220, S260], {
        options: [{ title: "Size", values: ["220 cm", "260 cm", "300 cm"] }],
      });
      const { data } = await api.post<{ product: { variants: { id: string; title: string }[] } }>(
        `/admin/products/${sofa.id}/variants`,
        {
          title: "300 cm",
          options: { Size: "300 cm" },
          prices: [{ currency_code: "egp", amount: 100_000 }],
        },
        shop.admin,
      );
      expect(await price(sofa, [280, 95, 80])).toEqual(priced(86_154)); // 80,000 × 280 ÷ 260
      const added = data.product.variants.find((v) => v.title === "300 cm")?.id ?? "";
      await api.post(
        `/admin/products/${sofa.id}/variants/${added}`,
        { length: 300, width: 95, height: 80 },
        shop.admin,
      );
      expect(await price(sofa, [280, 95, 80])).toEqual(priced(90_000)); // half way to 100,000

      const path = `/admin/custom-size-rules/${rules.Sofa ?? ""}`;
      await api.post(path, { ...SOFA_RULE, price_method: "next_size_up" }, shop.admin);
      expect(await price(sofa, [280, 95, 80])).toEqual(priced(100_000));
      await api.post(path, { ...SOFA_RULE, length_max_cm: 270 }, shop.admin);
      expect(await price(sofa, [280, 95, 80])).toEqual({ status: "outside_limits" });
    });

    it("leaves out a size without a price, and has none for a fabric nobody has measured", async () => {
      const sofa = await withRule("Sofa", [in_("Velvet", S220), in_("Velvet", S260)], {
        options: [
          { title: "Size", values: ["220 cm", "260 cm", "300 cm"] },
          { title: "Cover", values: ["Velvet", "Wool"] },
        ],
      });
      const add = async (body: Record<string, unknown>) => {
        const { data } = await api.post<{
          product: { variants: { id: string; title: string }[] };
        }>(`/admin/products/${sofa.id}/variants`, { prices: [], ...body }, shop.admin);
        return data.product.variants.find((v) => v.title === body.title)?.id;
      };
      await add({
        title: "300 cm / Velvet",
        options: { Size: "300 cm", Cover: "Velvet" },
        length: 300,
        width: 95,
        height: 80,
      });
      const velvet = sofa.variants["220 cm / Velvet"];
      expect(await price(sofa, [280, 95, 80], velvet)).toEqual(priced(86_154)); // 80,000 × 280 ÷ 260

      const wool = await add({
        title: "220 cm / Wool",
        options: { Size: "220 cm", Cover: "Wool" },
        prices: [{ currency_code: "egp", amount: 70_000 }],
      });
      // No price, WhatsApp instead, for this fabric only.
      expect(await price(sofa, [240, 95, 80], wool)).toEqual({ status: "outside_limits" });
      expect(await price(sofa, [240, 95, 80], velvet)).toEqual(priced(74_000));
    });

    describe("what it refuses", () => {
      it("a product without a rule, hidden or unknown, and a choice that is not its own", async () => {
        const plain = await addSized(api, shop, "Plain sofa", [S220]);
        const sofa = await withRule("Sofa", [S220], { handle: "ruled" });
        const asking = [240, 95, 80];
        expect(await refusal(ask(plain, asking))).toEqual({
          status: 404,
          message: `Product with id: ${plain.id} takes no custom sizes`,
        });
        expect(await refusal(ask({ ...sofa, id: "prod_x" }, asking))).toEqual({
          status: 404,
          message: "Product with id: prod_x was not found",
        });
        const other = plain.variants["220 cm"] ?? "";
        expect(await refusal(ask(sofa, asking, other))).toEqual({
          status: 404,
          message: `Variant with id: ${other} was not found`,
        });
        await api.post(`/admin/products/${sofa.id}`, { status: "draft" }, shop.admin);
        expect((await refusal(ask(sofa, asking))).status).toBe(404);
      });

      it("a size that is missing a side, not whole, or with a field it does not know", async () => {
        const sofa = await withRule("Sofa", [S220]);
        const variant_id = sofa.variants["220 cm"];
        const body = { product_id: sofa.id, variant_id, length_cm: 240, width_cm: 95 };
        const send = (changes: Record<string, unknown>) =>
          refusal(api.post(PATH, { ...body, height_cm: 80, ...changes }, shop.store()));
        expect(await refusal(api.post(PATH, body, shop.store()))).toEqual({
          status: 400,
          message: "Field 'height_cm' is required",
        });
        expect((await send({ length_cm: 240.5 })).message).toContain("length_cm");
        expect((await send({ width_cm: "95" })).message).toContain("width_cm");
        expect((await send({ length_cm: undefined })).message).toContain("length_cm");
        expect((await send({ colour: "green" })).message).toContain("colour");
        expect((await send({ colour: "green" })).status).toBe(400);
      });

      it("a request without the shop's key", async () => {
        const sofa = await withRule("Sofa", [S220]);
        const body = { product_id: sofa.id, variant_id: "x", length_cm: 240, width_cm: 95 };
        expect(await statusOf(api.post(PATH, body))).toBe(400);
      });
    });

    it("gives the shop each product's limits, and never the rule's name", async () => {
      const sofa = await withRule("Sofa", [S220]);
      const { data } = await api.get<{ products: { custom_size_rule?: object | null }[] }>(
        `/store/products?id=${sofa.id}&fields=id,custom_size_rule.measure,` +
          "custom_size_rule.length_min_cm,custom_size_rule.height_max_cm,custom_size_rule.name",
        shop.store(),
      );
      const limits = data.products[0]?.custom_size_rule;
      expect(limits).toMatchObject({ measure: "volume", length_min_cm: 130, height_max_cm: 100 });
      expect(limits).not.toHaveProperty("name"); // Medusa leaves out what a route does not allow
    });
  },
});
