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
  statusOf,
} from "../helpers";

// T078: a product's custom size rule, and the checks when its sizes or prices change later
// (contracts/admin-api.md, data-model.md "Validation rules", FR-014).
jest.setTimeout(240_000);

const egp = (amount: number) => ({ currency_code: "egp", amount });
const sides = (length: number, width: number, height: number) => ({ length, width, height });

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let rules: Record<string, string> = {};
    let sofa: SizedProductAnswer;
    const pick = (rule_id: unknown, id = sofa.id) =>
      api.post(`/admin/products/${id}/custom-size-rule`, { rule_id }, shop.admin);
    /** The product's rule as the panel reads it, through Medusa's own product route. */
    const picked = async (id = sofa.id) => {
      const { data } = await api.get<{
        product: { custom_size_rule?: { id: string; name: string } | null };
      }>(`/admin/products/${id}?fields=id,custom_size_rule.id,custom_size_rule.name`, shop.admin);
      return data.product.custom_size_rule?.name ?? null;
    };
    const variant = (title: string) =>
      `/admin/products/${sofa.id}/variants/${sofa.variants[title] ?? ""}`;
    const variantNow = async (title: string) =>
      (
        await api.get<{ variant: { length: number | null; height: number | null } }>(
          variant(title),
          shop.admin,
        )
      ).data.variant;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      rules = await ruleIds(api, shop);
      sofa = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm", Cover: "Velvet" }, sides: sides(220, 95, 80), price: 75_000 },
        { options: { Size: "260 cm", Cover: "Velvet" }, sides: sides(260, 95, 80), price: 87_500 },
        { options: { Size: "220 cm", Cover: "Linen" }, sides: sides(220, 95, 80), price: 68_000 },
      ]);
    });

    describe("picking a rule", () => {
      it("starts with none, takes one rule at a time, and can go back to none", async () => {
        expect(await picked()).toBeNull();
        const { data } = await pick(rules.Sofa);
        expect(data).toEqual({ rule_id: rules.Sofa });
        expect(await picked()).toBe("Sofa");
        await pick(rules.Mattress);
        expect(await picked()).toBe("Mattress");
        await pick(rules.Mattress); // the same again changes nothing
        expect(await picked()).toBe("Mattress");
        await pick(null);
        expect(await picked()).toBeNull();
        await pick(null);
        expect(await picked()).toBeNull();
      });

      it("refuses a product whose sizes lack a side the rule needs, and names them", async () => {
        const bed = await addSized(api, shop, "Maadi bed", [
          { options: { Size: "160 cm" }, sides: { length: 200, width: 160 }, price: 48_000 },
          { options: { Size: "180 cm" }, sides: { length: 200 }, price: 54_000 },
        ]);
        expect(await refusal(pick(rules.Sofa, bed.id))).toEqual({
          status: 400,
          message:
            'Not saved: The Sofa rule needs a width on every size. Missing on "180 cm". ' +
            'The Sofa rule needs a height on every size. Missing on "160 cm" and "180 cm".',
        });
        expect(await picked(bed.id)).toBeNull();
      });

      it("refuses a product with a size nobody has typed yet", async () => {
        const bed = await addSized(api, shop, "Maadi bed", [
          { options: { Size: "160 cm" }, sides: { length: 200, width: 160 }, price: 48_000 },
          { options: { Size: "180 cm" }, price: 54_000 },
        ]);
        const { message } = await refusal(pick(rules.Mattress, bed.id));
        expect(message).toContain('needs a width on every size. Missing on "180 cm".');
      });

      it("refuses two sizes that measure the same at different prices, and names them", async () => {
        const mattress = await addSized(api, shop, "Cloud mattress", [
          { options: { Size: "160 × 200" }, sides: { length: 200, width: 160 }, price: 20_000 },
          { options: { Size: "200 × 160" }, sides: { length: 160, width: 200 }, price: 21_000 },
        ]);
        expect(await refusal(pick(rules.Mattress, mattress.id))).toEqual({
          status: 400,
          message:
            'Not saved: "160 × 200" and "200 × 160" measure the same but have different prices.',
        });
      });

      it("answers 404 for a product or a rule that does not exist", async () => {
        expect(await refusal(pick(rules.Sofa, "prod_x"))).toEqual({
          status: 404,
          message: "Product with id: prod_x was not found",
        });
        const { status, message } = await refusal(pick("csrule_x"));
        expect([status, message]).toEqual([404, expect.stringContaining("csrule_x was not found")]);
      });

      it("refuses a body it does not know, and a request without the owner's session", async () => {
        expect((await refusal(pick(undefined))).status).toBe(400);
        expect((await refusal(pick(""))).status).toBe(400);
        const path = `/admin/products/${sofa.id}/custom-size-rule`;
        expect(await statusOf(api.post(path, { rule_id: null }))).toBe(401);
      });
    });

    describe("changing the sizes of a product with a rule", () => {
      beforeEach(async () => {
        await pick(rules.Sofa);
      });

      it("takes a size that still has every side", async () => {
        await api.post(variant("260 cm / Velvet"), { length: 265.5 }, shop.admin);
        expect(await variantNow("260 cm / Velvet")).toMatchObject({ length: 265.5 });
      });

      it("refuses a size that loses a side, and changes nothing", async () => {
        expect(
          await refusal(api.post(variant("260 cm / Velvet"), { height: null }, shop.admin)),
        ).toEqual({
          status: 400,
          message:
            "Not saved: Nile sofa: The Sofa rule needs a height on every size. " +
            'Missing on "260 cm / Velvet".',
        });
        expect(await variantNow("260 cm / Velvet")).toMatchObject({ length: 260, height: 80 });
      });

      it("refuses one size with two measurements, as after a slip of the finger", async () => {
        const { message } = await refusal(
          api.post(variant("220 cm / Linen"), { height: 8 }, shop.admin),
        );
        expect(message).toBe(
          "Not saved: Nile sofa: Each size needs the same measurements in every choice. " +
            'Now: 220×95×8 on "220 cm / Linen"; 220×95×80 on "220 cm / Velvet"; ' +
            '260×95×80 on "260 cm / Velvet".',
        );
        expect(await variantNow("220 cm / Linen")).toMatchObject({ height: 80 });
      });

      it("refuses a change from the bulk editor that breaks the rule, and changes nothing", async () => {
        const path = `/admin/products/${sofa.id}/variants/batch`;
        const update = [
          { id: sofa.variants["220 cm / Velvet"], length: 230 },
          { id: sofa.variants["220 cm / Linen"], length: 230, height: null },
        ];
        expect((await refusal(api.post(path, { update }, shop.admin))).status).toBe(400);
        expect(await variantNow("220 cm / Velvet")).toMatchObject({ length: 220 });
        // Both together are fine: the size follows in every fabric.
        await api.post(
          path,
          { update: update.map(({ id, length }) => ({ id, length })) },
          shop.admin,
        );
        expect(await variantNow("220 cm / Velvet")).toMatchObject({ length: 230 });
      });

      it("refuses a size or a price that makes two equal sizes cost differently", async () => {
        // 190 × 110 × 80 measures the same as 220 × 95 × 80.
        const turned = { length: 190, width: 110 };
        expect(await refusal(api.post(variant("260 cm / Velvet"), turned, shop.admin))).toEqual({
          status: 400,
          message:
            'Not saved: Nile sofa: "220 cm / Velvet" and "260 cm / Velvet" measure the same but ' +
            "have different prices.",
        });
        await api.post(
          variant("260 cm / Velvet"),
          { ...turned, prices: [egp(75_000)] },
          shop.admin,
        );
        const dearer = { prices: [egp(76_000)] };
        const { status } = await refusal(api.post(variant("220 cm / Velvet"), dearer, shop.admin));
        expect(status).toBe(400);
        // The refused price was not saved either: the same size can still change with it.
        await api.post(variant("260 cm / Velvet"), { height: 80.5 }, shop.admin);
        await api.post(variant("260 cm / Velvet"), { height: 80 }, shop.admin);
      });

      it("takes a new size without its sides, which Medusa's form cannot give it", async () => {
        const add = (body: Record<string, unknown>) =>
          api.post<{ product: { variants: { id: string; title: string }[] } }>(
            `/admin/products/${sofa.id}/variants`,
            { options: { Size: "260 cm", Cover: "Linen" }, prices: [egp(80_000)], ...body },
            shop.admin,
          );
        expect(await refusal(add({ title: "Half", length: 260 }))).toEqual({
          status: 400,
          message:
            'Not saved: Nile sofa: The Sofa rule needs a width on every size. Missing on "Half". ' +
            'The Sofa rule needs a height on every size. Missing on "Half".',
        });
        const { data } = await add({ title: "260 cm / Linen" });
        const added = data.product.variants.find((v) => v.title === "260 cm / Linen")?.id ?? "";
        sofa.variants["260 cm / Linen"] = added;
        // Other choices can still be changed while it waits, and then it gets its sides.
        await api.post(variant("220 cm / Linen"), { prices: [egp(69_000)] }, shop.admin);
        await api.post(variant("260 cm / Linen"), sides(260, 95, 80), shop.admin);
        expect(await variantNow("260 cm / Linen")).toMatchObject({ length: 260, height: 80 });
      });
    });

    it("leaves products without a rule alone", async () => {
      await api.post(variant("260 cm / Velvet"), { height: null }, shop.admin);
      expect(await variantNow("260 cm / Velvet")).toMatchObject({ height: null });
    });
  },
});
