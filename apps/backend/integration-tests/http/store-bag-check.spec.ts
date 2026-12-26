import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { createTranslationsWorkflow } from "@medusajs/medusa/core-flows";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  ARABIC,
  addSized,
  addStocked,
  type HttpClient,
  type HttpResponse,
  openBag,
  openShop,
  ruleIds,
  setStock,
  type Shop,
  type SizedProductAnswer,
  type SizeRow,
  SOFA_RULE,
} from "../helpers";

// T011: POST /store/carts/:id/check (contracts/store-api.md "The bag"; research R4): today's
// prices, custom sizes priced again from their rule, the lines that can no longer be ordered, the
// lead time of a line the workshop makes, and the totals (contracts/pricing.md).
jest.setTimeout(240_000);

const S220: SizeRow = {
  options: { Size: "220 cm" },
  sides: { length: 220, width: 95, height: 80 },
  price: 68_000,
};
const velvet = (size: string, length: number, price: number): SizeRow => ({
  options: { Size: size, Cover: "Velvet" },
  sides: { length, width: 95, height: 80 },
  price,
});

interface BagViewLine {
  id: string;
  productId: string;
  variantId: string;
  handle: string;
  title: string;
  thumbnail: string | null;
  options: { name: string; value: string }[];
  customSize: { lengthCm: number; widthCm: number; heightCm: number | null } | null;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  priceChanged: { from: number } | null;
  unavailable: "sold_out" | "hidden" | "size_not_allowed" | null;
  madeToOrder: boolean;
  leadTimeWeeks: number | null;
}
interface BagView {
  id: string;
  lines: BagViewLine[];
  count: number;
  pieces: number;
  coupon: null;
  delivery: null;
  together: { weeks: number | null } | null;
  total: number;
  vat: number;
  canPlace: boolean;
  email: string | null;
  address: null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cartId: string;
    let sofa: SizedProductAnswer;
    let variant: string;
    let rules: Record<string, string>;

    const add = async (body: Record<string, unknown>) =>
      (await api.post<BagView>(`/store/carts/${cartId}/bag-lines`, body, shop.store())).data;
    const check = async (locale?: string) =>
      (await api.post<BagView>(`/store/carts/${cartId}/check`, {}, shop.store(locale))).data;
    const only = (bag: BagView) => {
      expect(bag.lines).toHaveLength(1);
      return bag.lines[0] as BagViewLine;
    };
    const customSofa = { length_cm: 242, width_cm: 100, height_cm: 85 };
    const sale = (variantId: string, amount: number) =>
      api.post<{ price_list: { id: string } }>(
        "/admin/price-lists",
        {
          title: "Winter sale",
          description: "",
          type: "sale",
          status: "active",
          prices: [{ variant_id: variantId, currency_code: "egp", amount }],
        },
        shop.admin,
      );
    const leadTime = (productId: string, weeks: number) =>
      api.post(`/admin/products/${productId}/detail`, { lead_time_weeks: weeks }, shop.admin);

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      rules = await ruleIds(api, shop);
      sofa = await addSized(api, shop, "Nile sofa", [S220]);
      await api.post(
        `/admin/products/${sofa.id}/custom-size-rule`,
        { rule_id: rules.Sofa },
        shop.admin,
      );
      variant = sofa.variants["220 cm"] as string;
      cartId = await openBag(api, shop);
    });

    it("answers the bag: its lines, count, pieces, total and VAT line", async () => {
      await add({ variant_id: variant, quantity: 2 });
      await add({ variant_id: variant, custom_size: customSofa });
      const bag = await check();
      expect(bag).toMatchObject({
        id: cartId,
        count: 3,
        pieces: 219_658,
        coupon: null,
        delivery: null,
        total: 219_658,
        together: null, // everything is made to order (feature 005)
        vat: 26_976, // 219,658 × 14 / 114 = 26,975.54
        canPlace: false, // no contact or address before checkout (phase 2)
        email: null,
        address: null,
      });
      const standard = bag.lines.find((line) => line.customSize === null);
      expect(standard).toEqual({
        id: expect.any(String),
        productId: sofa.id,
        variantId: variant,
        handle: "nile-sofa",
        title: "Nile sofa",
        thumbnail: "http://localhost:9000/static/nile.jpg",
        options: [{ name: "Size", value: "220 cm" }],
        customSize: null,
        quantity: 2,
        unitPrice: 68_000,
        lineTotal: 136_000,
        priceChanged: null,
        unavailable: null,
        // Not kept in stock.
        madeToOrder: true,
        leadTimeWeeks: null,
      });
      // A custom size shows its measurements instead of the standard size it was priced from.
      expect(bag.lines.find((line) => line.customSize !== null)).toMatchObject({
        options: [],
        customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
        quantity: 1,
        unitPrice: 83_658,
      });
    });

    it("keeps a custom size's other choices, without the size it was priced from", async () => {
      const covered = await addSized(api, shop, "Velvet sofa", [
        velvet("220 cm", 220, 68_000),
        velvet("260 cm", 260, 80_000),
      ]);
      await api.post(
        `/admin/products/${covered.id}/custom-size-rule`,
        { rule_id: rules.Sofa },
        shop.admin,
      );
      const choice = covered.variants["260 cm / Velvet"];
      await add({ variant_id: choice });
      await add({
        variant_id: choice,
        custom_size: { length_cm: 240, width_cm: 95, height_cm: 80 },
      });
      const bag = await check();
      const byName = (line?: BagViewLine) =>
        [...(line?.options ?? [])].sort((a, b) => a.name.localeCompare(b.name));
      expect(byName(bag.lines.find((line) => line.customSize === null))).toEqual([
        { name: "Cover", value: "Velvet" },
        { name: "Size", value: "260 cm" },
      ]);
      expect(bag.lines.find((line) => line.customSize !== null)).toMatchObject({
        options: [{ name: "Cover", value: "Velvet" }],
        unitPrice: 74_000,
      });
    });

    it("answers an empty bag", async () => {
      expect(await check()).toMatchObject({ lines: [], count: 0, pieces: 0, total: 0, vat: 0 });
    });

    it("shows the VAT of a sale price as contracts/pricing.md example 4", async () => {
      const armchair = await addSized(api, shop, "Armchair", [
        { options: { Size: "One" }, price: 47_990 },
      ]);
      await sale(armchair.variants.One as string, 40_792);
      await add({ variant_id: armchair.variants.One });
      expect(await check()).toMatchObject({ pieces: 40_792, total: 40_792, vat: 5_010 });
    });

    describe("today's prices", () => {
      it("follows a price the owner changed, and says what it was (FR-007)", async () => {
        await add({ variant_id: variant });
        await api.post(
          `/admin/products/${sofa.id}/variants/${variant}`,
          { prices: [{ currency_code: "egp", amount: 70_000 }] },
          shop.admin,
        );
        expect(only(await check())).toMatchObject({
          unitPrice: 70_000,
          lineTotal: 70_000,
          priceChanged: { from: 68_000 },
        });
      });

      it("follows a sale as it starts and ends", async () => {
        await add({ variant_id: variant });
        const { data } = await sale(variant, 60_000);
        expect(only(await check())).toMatchObject({
          unitPrice: 60_000,
          priceChanged: { from: 68_000 },
        });
        await api.post(`/admin/price-lists/${data.price_list.id}`, { status: "draft" }, shop.admin);
        expect(only(await check())).toMatchObject({ unitPrice: 68_000, priceChanged: null });
      });

      it("prices a custom size again from its rule's sizes", async () => {
        await add({ variant_id: variant, custom_size: customSofa });
        await api.post(
          `/admin/products/${sofa.id}/variants/${variant}`,
          { prices: [{ currency_code: "egp", amount: 70_000 }] },
          shop.admin,
        );
        // 70,000 × (242 × 100 × 85) ÷ (220 × 95 × 80) = 86,118.42
        expect(only(await check())).toMatchObject({
          unitPrice: 86_118,
          priceChanged: { from: 83_658 },
          unavailable: null,
        });
      });
    });

    describe("lines that can no longer be ordered (FR-008)", () => {
      it("a custom size whose rule was removed, or whose limits no longer hold it", async () => {
        await add({ variant_id: variant, custom_size: customSofa });
        await api.post(
          `/admin/custom-size-rules/${rules.Sofa as string}`,
          { ...SOFA_RULE, length_max_cm: 240 },
          shop.admin,
        );
        expect(only(await check())).toMatchObject({
          unavailable: "size_not_allowed",
          unitPrice: 83_658,
        });
        await api.post(
          `/admin/custom-size-rules/${rules.Sofa as string}`,
          { ...SOFA_RULE },
          shop.admin,
        );
        expect(only(await check()).unavailable).toBeNull();
        await api.post(
          `/admin/products/${sofa.id}/custom-size-rule`,
          { rule_id: null },
          shop.admin,
        );
        const bag = await check();
        expect(only(bag)).toMatchObject({ unavailable: "size_not_allowed", leadTimeWeeks: null });
        expect(bag).toMatchObject({ canPlace: false, pieces: 0, total: 0, count: 1 });
      });

      it("a product unpublished, taken out of the channel or deleted", async () => {
        await add({ variant_id: variant });
        await api.post(`/admin/products/${sofa.id}`, { status: "draft" }, shop.admin);
        expect(only(await check())).toMatchObject({ unavailable: "hidden", title: "Nile sofa" });
        await api.post(`/admin/products/${sofa.id}`, { status: "published" }, shop.admin);
        expect(only(await check()).unavailable).toBeNull();
        await api.post(
          `/admin/sales-channels/${shop.channelId}/products`,
          { remove: [sofa.id] },
          shop.admin,
        );
        expect(only(await check()).unavailable).toBe("hidden");
        await api.delete(`/admin/products/${sofa.id}`, shop.admin);
        // The line keeps the name, address and photo it had when it was added.
        expect(only(await check())).toMatchObject({
          unavailable: "hidden",
          title: "Nile sofa",
          handle: "nile-sofa",
          thumbnail: "http://localhost:9000/static/nile.jpg",
          options: [],
        });
      });

      it("a choice tracked with no stock left and no backorder", async () => {
        const oneOff = await addStocked(api, shop, "One-off chair", { stock: 1, backorder: false });
        await add({ variant_id: oneOff.variantId });
        expect(only(await check()).unavailable).toBeNull();
        await setStock(api, shop, oneOff.productId, oneOff.variantId, 0);
        const bag = await check();
        expect(only(bag).unavailable).toBe("sold_out");
        expect(bag.canPlace).toBe(false);
      });
    });

    describe("the lead time of a line the workshop makes (edge cases)", () => {
      it("is the product's for stock not tracked, none left, or a custom size", async () => {
        await leadTime(sofa.id, 6);
        const made = await addStocked(api, shop, "Made chair", { stock: 0, backorder: true });
        await leadTime(made.productId, 4);
        await add({ variant_id: variant });
        await add({ variant_id: variant, custom_size: customSofa });
        await add({ variant_id: made.variantId });
        const weeks = (await check()).lines.map((line) => [
          line.title,
          line.customSize !== null,
          line.leadTimeWeeks,
        ]);
        expect(weeks.sort()).toEqual([
          ["Made chair", false, 4],
          ["Nile sofa", false, 6],
          ["Nile sofa", true, 6],
        ]);
      });

      it("is null for a piece ready to ship, and for a product without one", async () => {
        const ready = await addStocked(api, shop, "Ready chair", { stock: 2, backorder: true });
        await leadTime(ready.productId, 4);
        await add({ variant_id: ready.variantId, quantity: 2 });
        await add({ variant_id: variant });
        const bag = await check();
        expect(
          bag.lines.map((line) => [line.title, line.madeToOrder, line.leadTimeWeeks]).sort(),
        ).toEqual([
          ["Nile sofa", true, null],
          ["Ready chair", false, null],
        ]);
        // A third chair is more than the stock: the line is made to order.
        await add({ variant_id: ready.variantId });
        expect(
          (await check()).lines.find((line) => line.title === "Ready chair")?.leadTimeWeeks,
        ).toBe(4);
      });
    });

    describe("pieces that arrive together (feature 005, FR-011)", () => {
      it("says so for pieces of both kinds, with the longest lead time when it is known", async () => {
        const ready = await addStocked(api, shop, "Ready chair", { stock: 2, backorder: true });
        await leadTime(ready.productId, 9);
        await add({ variant_id: ready.variantId });
        expect((await check()).together).toBeNull();
        await add({ variant_id: variant });
        // No lead time on its product yet.
        expect((await check()).together).toEqual({ weeks: null });
        await leadTime(sofa.id, 6);
        const made = await addStocked(api, shop, "Made chair", { stock: 0, backorder: true });
        await leadTime(made.productId, 4);
        const bag = await add({ variant_id: made.variantId });
        expect(bag.together).toEqual({ weeks: 6 });
        expect((await check()).together).toEqual({ weeks: 6 });
      });

      it("does not count a piece that can no longer be ordered", async () => {
        const last = await addStocked(api, shop, "Last chair", { stock: 1, backorder: false });
        await add({ variant_id: last.variantId });
        await add({ variant_id: variant });
        expect((await check()).together).toEqual({ weeks: null });
        await setStock(api, shop, last.productId, last.variantId, 0);
        expect((await check()).together).toBeNull();
      });
    });

    it("answers in the asked language", async () => {
      const { data } = await api.get<{
        product: {
          options: { id: string; title: string; values: { id: string; value: string }[] }[];
        };
      }>(`/admin/products/${sofa.id}?fields=options.id,options.title,options.values.*`, shop.admin);
      const size = data.product.options.find((o) => o.title === "Size");
      await createTranslationsWorkflow(getContainer()).run({
        input: {
          translations: [
            {
              reference: "product",
              reference_id: sofa.id,
              locale_code: ARABIC,
              translations: { title: "كنبة النيل" },
            },
            {
              reference: "product_option",
              reference_id: size?.id as string,
              locale_code: ARABIC,
              translations: { title: "المقاس" },
            },
            {
              reference: "product_option_value",
              reference_id: size?.values[0]?.id as string,
              locale_code: ARABIC,
              translations: { value: "٢٢٠ سم" },
            },
          ],
        },
      });
      await add({ variant_id: variant });
      expect(only(await check(ARABIC))).toMatchObject({
        title: "كنبة النيل",
        options: [{ name: "المقاس", value: "٢٢٠ سم" }],
      });
      expect(only(await check()).title).toBe("Nile sofa");
    });

    it("answers no_bag for a bag that does not exist or was ordered", async () => {
      const gone = async () => {
        try {
          await api.post(`/store/carts/${cartId}/check`, {}, shop.store());
        } catch (error) {
          const { status, data } = (error as { response: HttpResponse<unknown> }).response;
          return { status, data };
        }
        throw new Error("Expected the bag to be refused");
      };
      const answer = {
        status: 404,
        data: { code: "no_bag", message: "This bag was not found" },
      };
      await getContainer()
        .resolve(Modules.CART)
        .updateCarts([{ id: cartId, completed_at: new Date() }]);
      expect(await gone()).toEqual(answer);
      cartId = "cart_unknown";
      expect(await gone()).toEqual(answer);
    });
  },
});
