import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addSized,
  type HttpClient,
  openShop,
  refusal,
  type RuleAnswer,
  ruleIds,
  type Shop,
  SOFA_RULE,
  statusOf,
} from "../helpers";

// T077: the "Custom size rules" page's routes (contracts/admin-api.md, FR-012).
jest.setTimeout(240_000);

const PATH = "/admin/custom-size-rules";
const MATTRESS_RULE = {
  name: "Mattress",
  measure: "area",
  price_method: "next_size_up",
  length_min_cm: 70,
  length_max_cm: 300,
  width_min_cm: 70,
  width_max_cm: 300,
  height_min_cm: null,
  height_max_cm: null,
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let rules: Record<string, string> = {};
    const rule = (name: string) => `${PATH}/${rules[name] ?? ""}`;
    const list = async () =>
      (await api.get<{ custom_size_rules: RuleAnswer[] }>(PATH, shop.admin)).data.custom_size_rules;
    const addSofa = async (sides: { length?: number; width?: number; height?: number }) => {
      const product = await addSized(api, shop, "Nile sofa", [
        { options: { Size: "220 cm" }, sides, price: 68_000 },
      ]);
      return product.id;
    };
    const pick = (productId: string, rule_id: string | null) =>
      api.post(`/admin/products/${productId}/custom-size-rule`, { rule_id }, shop.admin);

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      rules = await ruleIds(api, shop);
    });

    it("lists the rules by name, each with how many products use it", async () => {
      const id = await addSofa({ length: 220, width: 95, height: 80 });
      await pick(id, rules.Sofa as string);
      expect(await list()).toEqual([
        { id: rules.Mattress, ...MATTRESS_RULE, product_count: 0 },
        { id: rules.Sofa, ...SOFA_RULE, product_count: 1 },
      ]);
      await api.delete(`/admin/products/${id}`, shop.admin);
      expect((await list()).map((r) => r.product_count)).toEqual([0, 0]);
    });

    it("adds a rule, and changes one for every product that uses it", async () => {
      const added = await api.post<{ custom_size_rule: RuleAnswer }>(
        PATH,
        { ...SOFA_RULE, name: "  Corner sofa ", length_max_cm: 400 },
        shop.admin,
      );
      expect(added.data.custom_size_rule).toEqual({
        id: expect.stringMatching(/^csrule_/),
        ...SOFA_RULE,
        name: "Corner sofa",
        length_max_cm: 400,
        product_count: 0,
      });

      await pick(await addSofa({ length: 220, width: 95, height: 80 }), rules.Sofa as string);
      const changed = await api.post<{ custom_size_rule: RuleAnswer }>(
        rule("Sofa"),
        { ...SOFA_RULE, name: "Two-seater", length_max_cm: 240 },
        shop.admin,
      );
      expect(changed.data.custom_size_rule).toMatchObject({
        id: rules.Sofa,
        name: "Two-seater",
        length_max_cm: 240,
        product_count: 1,
      });
      expect((await list()).map((r) => r.name)).toEqual(["Corner sofa", "Mattress", "Two-seater"]);
    });

    it("needs no height for a rule by area", async () => {
      const { height_min_cm, height_max_cm, ...noHeight } = MATTRESS_RULE;
      expect([height_min_cm, height_max_cm]).toEqual([null, null]);
      const { data } = await api.post<{ custom_size_rule: RuleAnswer }>(
        PATH,
        { ...noHeight, name: "Topper" },
        shop.admin,
      );
      expect(data.custom_size_rule).toMatchObject({ ...MATTRESS_RULE, name: "Topper" });
    });

    it.each([
      [{ ...SOFA_RULE, width_min_cm: 121 }, "The smallest width is above the biggest"],
      [{ ...SOFA_RULE, length_min_cm: 321 }, "The smallest length is above the biggest"],
      [{ ...SOFA_RULE, height_min_cm: 101 }, "The smallest height is above the biggest"],
      [{ ...SOFA_RULE, height_max_cm: null }, "A rule by volume needs a smallest and a biggest"],
      [{ ...MATTRESS_RULE, height_min_cm: 20 }, "a rule by area has none"],
      [{ ...SOFA_RULE, name: "  " }, "name"],
      [{ ...SOFA_RULE, length_min_cm: 130.5 }, "length_min_cm"],
      [{ ...SOFA_RULE, length_min_cm: 0 }, "length_min_cm"],
      [{ ...SOFA_RULE, length_max_cm: 3200 }, "length_max_cm"],
      [{ ...SOFA_RULE, measure: "length" }, "measure"],
      [{ ...SOFA_RULE, price_method: "nearest" }, "price_method"],
      [{ ...SOFA_RULE, colour: "green" }, "colour"],
    ])("refuses %j, when adding and when changing", async (body, words) => {
      for (const path of [PATH, rule("Sofa")]) {
        const { status, message } = await refusal(api.post(path, body, shop.admin));
        expect(status).toBe(400);
        expect(message).toContain(words);
      }
      expect(await list()).toHaveLength(2);
      expect(await list()).toContainEqual({ id: rules.Sofa, ...SOFA_RULE, product_count: 0 });
    });

    it("refuses to measure something a product of the rule does not have", async () => {
      await pick(await addSofa({ length: 200, width: 160 }), rules.Mattress as string);
      const byVolume = {
        ...MATTRESS_RULE,
        measure: "volume",
        height_min_cm: 10,
        height_max_cm: 40,
      };
      expect(await refusal(api.post(rule("Mattress"), byVolume, shop.admin))).toEqual({
        status: 400,
        message:
          'Not saved: Nile sofa: The Mattress rule needs a height on every size. Missing on "220 cm".',
      });
      expect(await list()).toContainEqual({
        id: rules.Mattress,
        ...MATTRESS_RULE,
        product_count: 1,
      });
    });

    it("measures something else when every product can follow", async () => {
      await pick(await addSofa({ length: 220, width: 95, height: 80 }), rules.Mattress as string);
      const byVolume = {
        ...MATTRESS_RULE,
        measure: "volume",
        height_min_cm: 10,
        height_max_cm: 90,
      };
      const { status } = await api.post(rule("Mattress"), byVolume, shop.admin);
      expect(status).toBe(200);
    });

    it("deletes a rule nobody uses, and refuses while products do", async () => {
      const id = await addSofa({ length: 220, width: 95, height: 80 });
      await pick(id, rules.Sofa as string);
      expect(await refusal(api.delete(rule("Sofa"), shop.admin))).toEqual({
        status: 409,
        message: "Used by 1 product",
      });
      const second = await addSized(api, shop, "Siwa sofa", [
        {
          options: { Size: "160 cm" },
          sides: { length: 160, width: 90, height: 78 },
          price: 50_000,
        },
      ]);
      await pick(second.id, rules.Sofa as string);
      expect((await refusal(api.delete(rule("Sofa"), shop.admin))).message).toBe(
        "Used by 2 products",
      );

      await pick(id, null);
      await pick(second.id, null);
      const { status, data } = await api.delete(rule("Sofa"), shop.admin);
      expect([status, data]).toEqual([
        200,
        { id: rules.Sofa, object: "custom_size_rule", deleted: true },
      ]);
      expect((await list()).map((r) => r.name)).toEqual(["Mattress"]);
    });

    it("answers 404 for a rule that does not exist", async () => {
      const missing = { status: 404, message: "Custom size rule with id: csrule_x was not found" };
      expect(await refusal(api.post(`${PATH}/csrule_x`, SOFA_RULE, shop.admin))).toEqual(missing);
      expect(await refusal(api.delete(`${PATH}/csrule_x`, shop.admin))).toEqual(missing);
    });

    it("refuses requests without the owner's session", async () => {
      expect(await statusOf(api.get(PATH))).toBe(401);
      expect(await statusOf(api.post(PATH, SOFA_RULE))).toBe(401);
      expect(await statusOf(api.post(rule("Sofa"), SOFA_RULE))).toBe(401);
      expect(await statusOf(api.delete(rule("Sofa")))).toBe(401);
    });
  },
});
