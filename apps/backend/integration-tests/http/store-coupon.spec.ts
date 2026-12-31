import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { createStep, createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { roundCouponStep } from "../../src/workflows/hooks/round-coupon";
import {
  addCode,
  addLine,
  addPriced,
  adjustmentsOf,
  applyCode,
  type BagViewAnswer,
  checkBag,
  fillDetails,
  type HttpClient,
  medusaTotals,
  openBag,
  openShop,
  placeBag,
  readyBag,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  insideOneWindow,
} from "../helpers";

// T089: the shopper's code (contracts/store-api.md "coupon", contracts/pricing.md examples 3, 5,
// 6, 7 and 9, FR-029 to FR-031): one code a bag, its discount in whole pounds on every line, and
// the reasons a code is refused, which leave the bag as it was.
jest.setTimeout(240_000);

/** The rounding, then a change that fails: a workflow failing after its rounding undoes it. */
const failingStep = createStep("fail-after-rounding", () => {
  throw new Error("A later change failed");
});
const roundThenFailWorkflow = createWorkflow("round-then-fail", (input: { cart_id: string }) => {
  roundCouponStep(input);
  failingStep();
  return new WorkflowResponse(input.cart_id);
});

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    const bagWith = async (...variantIds: string[]) => {
      const cartId = await openBag(api, shop);
      for (const variantId of variantIds) await addLine(api, shop, cartId, variantId);
      return cartId;
    };
    const apply = async (cartId: string, code: string) =>
      (await applyCode(api, shop, cartId, code)).data;
    const adjustments = (cartId: string) => adjustmentsOf(getContainer(), cartId);
    /** The sofa at EGP 68,000 and the armchair on sale at 40,792 (from 50,990). */
    const sofaAndSaleArmchair = async () => {
      const sofa = await addPriced(api, shop, "Nile sofa", 68_000);
      const armchair = await addPriced(api, shop, "Linen armchair", 50_990);
      await api.post(
        "/admin/price-lists",
        {
          title: "Winter sale",
          description: "",
          type: "sale",
          status: "active",
          prices: [{ variant_id: armchair.variantId, currency_code: "egp", amount: 40_792 }],
        },
        shop.admin,
      );
      return { sofa: sofa.variantId, armchair: armchair.variantId };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 1_000 });
      await addCode(api, shop, "SHOWROOM10");
    });

    describe("POST /store/carts/:id/coupon", () => {
      it("example 3: 10% off EGP 47,990 before a governorate, its case ignored", async () => {
        const { variantId } = await addPriced(api, shop, "Linen armchair", 47_990);
        const cartId = await bagWith(variantId);
        expect(await apply(cartId, " showroom10 ")).toMatchObject({
          pieces: 47_990,
          code: "SHOWROOM10",
          coupon: { code: "SHOWROOM10", discount: 4_799 },
          codeRemoved: null,
          delivery: null,
          total: 43_191,
          vat: 5_304,
        });
        expect((await adjustments(cartId)).items).toEqual({
          [variantId]: [{ code: "SHOWROOM10", amount: 4_799 }],
        });
      });

      it("example 5: the sofa and the sale armchair to Alexandria, shared in whole pounds", async () => {
        const { sofa, armchair } = await sofaAndSaleArmchair();
        const cartId = await bagWith(sofa, armchair);
        await fillDetails(api, shop, cartId);
        expect(await apply(cartId, "SHOWROOM10")).toMatchObject({
          pieces: 108_792,
          coupon: { code: "SHOWROOM10", discount: 10_879 },
          delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: null },
          total: 99_413,
          vat: 12_209,
        });
        expect((await adjustments(cartId)).items).toEqual({
          [sofa]: [{ code: "SHOWROOM10", amount: 6_800 }],
          [armchair]: [{ code: "SHOWROOM10", amount: 4_079 }],
        });
        // Medusa's own total, which the order and its payment take, is the bag's.
        expect(await medusaTotals(api, shop, cartId)).toMatchObject({
          discount_total: 10_879,
          total: 99_413,
        });
      });

      it("example 6: EGP 500 off the same bag, 313 and 187", async () => {
        await addCode(api, shop, "SAVE500", { kind: "amount", value: 500 });
        const { sofa, armchair } = await sofaAndSaleArmchair();
        const cartId = await bagWith(sofa, armchair);
        await fillDetails(api, shop, cartId);
        expect(await apply(cartId, "SAVE500")).toMatchObject({
          coupon: { code: "SAVE500", discount: 500 },
          total: 109_792,
          vat: 13_483,
        });
        expect((await adjustments(cartId)).items).toEqual({
          [sofa]: [{ code: "SAVE500", amount: 313 }],
          [armchair]: [{ code: "SAVE500", amount: 187 }],
        });
      });

      it("example 7: a code larger than the pieces takes them all and leaves the fee", async () => {
        await addCode(api, shop, "BIG", { kind: "amount", value: 50_000 });
        const { variantId } = await addPriced(api, shop, "Linen armchair", 47_990);
        const cartId = await bagWith(variantId);
        await fillDetails(api, shop, cartId);
        expect(await apply(cartId, "BIG")).toMatchObject({
          coupon: { code: "BIG", discount: 47_990 },
          total: 1_500,
          vat: 184,
        });
      });

      it("example 9: 10% of EGP 47,995 rounds 4,799.50 up to 4,800", async () => {
        const { variantId } = await addPriced(api, shop, "Oak table", 47_995);
        expect(await apply(await bagWith(variantId), "SHOWROOM10")).toMatchObject({
          coupon: { code: "SHOWROOM10", discount: 4_800 },
          total: 43_195,
        });
      });

      it("a second code replaces the first: one code a bag", async () => {
        await addCode(api, shop, "SAVE500", { kind: "amount", value: 500 });
        const { variantId } = await addPriced(api, shop, "Linen armchair", 47_990);
        const cartId = await bagWith(variantId);
        await apply(cartId, "SHOWROOM10");
        expect((await apply(cartId, "SAVE500")).coupon).toEqual({ code: "SAVE500", discount: 500 });
        expect((await adjustments(cartId)).items).toEqual({
          [variantId]: [{ code: "SAVE500", amount: 500 }],
        });
      });

      describe("refuses a code that cannot be used, leaving the bag as it was", () => {
        let cartId: string;
        let before: BagViewAnswer;

        beforeEach(async () => {
          const { variantId } = await addPriced(api, shop, "Linen armchair", 47_990);
          cartId = await bagWith(variantId);
          before = await apply(cartId, "SHOWROOM10");
        });

        const refused = async (code: string) => {
          const answer = await refusedWith(applyCode(api, shop, cartId, code));
          expect(await checkBag(api, shop, cartId)).toEqual(before);
          return answer;
        };

        it("unknown: no such code, or an offer's internal code", async () => {
          await api.post("/admin/delivery-offers", { name: "Free delivery" }, shop.admin);
          for (const code of ["NOPE", "OFFER-1", ""]) {
            expect(await refused(code)).toMatchObject({ status: 400, data: { code: "unknown" } });
          }
        });

        it("ended: its last day has passed", async () => {
          await addCode(api, shop, "OLD", { endsOn: "2026-01-31" });
          expect(await refused("OLD")).toMatchObject({ status: 400, data: { code: "ended" } });
        });

        it("used_up: placed orders reached its limit", async () => {
          const id = await addCode(api, shop, "ONCE", { kind: "amount", value: 500, limit: 1 });
          await getContainer()
            .resolve(ContainerRegistrationKeys.PG_CONNECTION)("promotion")
            .where({ id })
            .update({ used: 1 });
          expect(await refused("ONCE")).toMatchObject({ status: 400, data: { code: "used_up" } });
        });

        it("below_minimum, with the minimum (example 10)", async () => {
          await addCode(api, shop, "MIN50K", { minOrder: 50_000 });
          expect(await refused("MIN50K")).toMatchObject({
            status: 400,
            data: { code: "below_minimum", min_order: 50_000 },
          });
        });

        it("a request that is not a code", async () => {
          expect(
            await refusedWith(
              api.post(`/store/carts/${cartId}/coupon`, { code: 10 }, shop.store()),
            ),
          ).toMatchObject({ status: 400, data: { code: "invalid" } });
        });
      });

      it("a bag that does not exist: 404 no_bag", async () => {
        expect(await refusedWith(applyCode(api, shop, "cart_none", "SHOWROOM10"))).toMatchObject({
          status: 404,
          data: { code: "no_bag" },
        });
      });
    });

    describe("DELETE /store/carts/:id/coupon", () => {
      it("takes the code off", async () => {
        const { variantId } = await addPriced(api, shop, "Linen armchair", 47_990);
        const cartId = await bagWith(variantId);
        await apply(cartId, "SHOWROOM10");
        const { data } = await api.delete<BagViewAnswer>(
          `/store/carts/${cartId}/coupon`,
          shop.store(),
        );
        expect(data).toMatchObject({ code: null, coupon: null, codeRemoved: null, total: 47_990 });
        expect((await adjustments(cartId)).items).toEqual({ [variantId]: [] });
      });
    });

    describe("after the bag changes", () => {
      it("keeps every share in whole pounds through Medusa's own changes (the rounding hook)", async () => {
        const { sofa, armchair } = await sofaAndSaleArmchair();
        const cartId = await bagWith(sofa, armchair);
        await fillDetails(api, shop, cartId);
        await apply(cartId, "SHOWROOM10");
        const lineOf = async (variantId: string) =>
          (
            await api.get<{ cart: { items: { id: string; variant_id: string }[] } }>(
              `/store/carts/${cartId}?fields=items.id,items.variant_id`,
              shop.store(),
            )
          ).data.cart.items.find((item) => item.variant_id === variantId)?.id as string;
        // A quantity through Medusa's own route: 10% of 149,584 is 14,958, as 6,800 and 8,158.
        await api.post(
          `/store/carts/${cartId}/line-items/${await lineOf(armchair)}`,
          { quantity: 2 },
          shop.store(),
        );
        expect((await adjustments(cartId)).items).toEqual({
          [sofa]: [{ code: "SHOWROOM10", amount: 6_800 }],
          [armchair]: [{ code: "SHOWROOM10", amount: 8_158 }],
        });
        // An address in another governorate, through Medusa's own route.
        await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-gz" } });
        expect((await adjustments(cartId)).items).toEqual({
          [sofa]: [{ code: "SHOWROOM10", amount: 6_800 }],
          [armchair]: [{ code: "SHOWROOM10", amount: 8_158 }],
        });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          coupon: { code: "SHOWROOM10", discount: 14_958 },
          delivery: { governorate: "eg-gz", fee: 1_000 },
          total: 149_584 - 14_958 + 1_000,
        });
      });

      it("a change that fails after the rounding puts the amounts back, or leaves them", async () => {
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await bagWith(variantId);
        await apply(cartId, "SHOWROOM10");
        const cart = getContainer().resolve(Modules.CART);
        const [item] = await cart.listLineItems(
          { cart_id: cartId },
          { relations: ["adjustments"] },
        );
        const found = item?.adjustments?.[0];
        const setAmount = (amount: number) =>
          cart.upsertLineItemAdjustments([{ id: found?.id, item_id: item?.id as string, amount }]);
        const failed = async () => {
          const error = await roundThenFailWorkflow(getContainer())
            .run({ input: { cart_id: cartId } })
            .then(
              () => null,
              (thrown: unknown) => thrown as Error,
            );
          expect(error?.message).toBe("A later change failed");
          return (await adjustments(cartId)).items[variantId];
        };
        // Rounded to 3,000, then put back as it was.
        await setAmount(2_999.5);
        expect(await failed()).toEqual([{ code: "SHOWROOM10", amount: 2_999.5 }]);
        // Already whole: nothing to put back.
        await setAmount(3_000);
        expect(await failed()).toEqual([{ code: "SHOWROOM10", amount: 3_000 }]);
      });

      it("a bag that falls below the minimum loses the code at the next check, with its reason", async () => {
        await addCode(api, shop, "MIN50K", { minOrder: 50_000 });
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await openBag(api, shop);
        const bag = await addLine(api, shop, cartId, variantId, { quantity: 2 });
        expect((await apply(cartId, "MIN50K")).coupon).toEqual({ code: "MIN50K", discount: 6_000 });
        await api.post(
          `/store/carts/${cartId}/line-items/${bag.lines[0]?.id as string}`,
          { quantity: 1 },
          shop.store(),
        );
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          coupon: null,
          codeRemoved: { code: "MIN50K", reason: "below_minimum", minOrder: 50_000 },
          total: 30_000,
        });
        expect((await adjustments(cartId)).items).toEqual({ [variantId]: [] });
        // Said once: the next check has nothing to say.
        expect((await checkBag(api, shop, cartId)).codeRemoved).toBeNull();
      });

      it("a code Medusa dropped on its own refresh is still explained (D27)", async () => {
        const id = await addCode(api, shop, "WINTER");
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await openBag(api, shop);
        const bag = await addLine(api, shop, cartId, variantId);
        await apply(cartId, "WINTER");
        await api.post(`/admin/coupon-codes/${id}/end`, {}, shop.admin);
        // Medusa's own quantity change refreshes the bag's promotions and drops the ended code.
        await api.post(
          `/store/carts/${cartId}/line-items/${bag.lines[0]?.id as string}`,
          { quantity: 2 },
          shop.store(),
        );
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          code: null,
          coupon: null,
          codeRemoved: { code: "WINTER", reason: "ended", minOrder: null },
          total: 60_000,
        });
      });

      it("a code ended after it was applied is taken off at the next check", async () => {
        const id = await addCode(api, shop, "WINTER");
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await bagWith(variantId);
        await apply(cartId, "WINTER");
        await api.post(`/admin/coupon-codes/${id}/end`, {}, shop.admin);
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          coupon: null,
          codeRemoved: { code: "WINTER", reason: "ended", minOrder: null },
          total: 30_000,
        });
      });
    });

    // Review of PR #34, findings 1, 4, 7, 10 and 5.
    describe("codes changed outside the bag", () => {
      it("a code deleted while a bag holds it: the bag says why, and is placed at full price", async () => {
        const id = await addCode(api, shop, "GONE10");
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const { cartId } = await readyBag(api, shop, variantId);
        await apply(cartId, "GONE10");
        await api.delete(`/admin/coupon-codes/${id}`, shop.admin);
        const bag = await checkBag(api, shop, cartId);
        expect(bag).toMatchObject({
          code: null,
          coupon: null,
          codeRemoved: { code: "GONE10", reason: "unknown", minOrder: null },
          total: 31_500,
        });
        expect((await placeBag(api, shop, cartId, bag.total)).status).toBe(200);
      });

      it("a bag whose code was deleted can take it off or take another", async () => {
        const id = await addCode(api, shop, "GONE10");
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await bagWith(variantId);
        await apply(cartId, "GONE10");
        await api.delete(`/admin/coupon-codes/${id}`, shop.admin);
        const { data } = await api.delete<BagViewAnswer>(
          `/store/carts/${cartId}/coupon`,
          shop.store(),
        );
        expect(data).toMatchObject({ code: null, total: 30_000 });
        expect(await apply(cartId, "SHOWROOM10")).toMatchObject({
          coupon: { code: "SHOWROOM10", discount: 3_000 },
          total: 27_000,
        });
      });

      it("a code turned off in Medusa's own Promotions page counts as ended", async () => {
        const id = await addCode(api, shop, "PAUSE10");
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await bagWith(variantId);
        await apply(cartId, "PAUSE10");
        await api.post(`/admin/promotions/${id}`, { status: "inactive" }, shop.admin);
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          coupon: null,
          codeRemoved: { code: "PAUSE10", reason: "ended" },
          total: 30_000,
        });
        expect((await medusaTotals(api, shop, cartId)).total).toBe(30_000);
        expect(await refusedWith(applyCode(api, shop, cartId, "PAUSE10"))).toMatchObject({
          status: 400,
          data: { code: "ended" },
        });
      });

      it("a bag already ordered with a code answers no_bag", async () => {
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const { cartId } = await readyBag(api, shop, variantId);
        const { total } = await apply(cartId, "SHOWROOM10");
        await placeBag(api, shop, cartId, total);
        expect(
          await refusedWith(api.post(`/store/carts/${cartId}/check`, {}, shop.store())),
        ).toMatchObject({ status: 404, data: { code: "no_bag" } });
        expect(await refusedWith(applyCode(api, shop, cartId, "SHOWROOM10"))).toMatchObject({
          status: 404,
          data: { code: "no_bag" },
        });
      });
    });

    describe("Medusa's own bag routes", () => {
      it("refuse codes and the bag's metadata; the shop's own fields still save", async () => {
        expect(
          await statusOf(
            api.post(
              "/store/carts",
              { region_id: shop.regionId, promo_codes: ["SHOWROOM10"] },
              shop.store(),
            ),
          ),
        ).toBe(400);
        expect(
          await statusOf(
            api.post("/store/carts", { region_id: shop.regionId, metadata: {} }, shop.store()),
          ),
        ).toBe(400);
        const cartId = await openBag(api, shop);
        for (const body of [
          { promo_codes: ["SHOWROOM10"] },
          { metadata: { code: "SHOWROOM10" } },
        ]) {
          expect(await statusOf(api.post(`/store/carts/${cartId}`, body, shop.store()))).toBe(400);
        }
        expect(
          await statusOf(
            api.post(`/store/carts/${cartId}`, { email: "mona@example.com" }, shop.store()),
          ),
        ).toBe(200);
        expect((await checkBag(api, shop, cartId)).code).toBeNull();
      });

      it("refuse a text the database can't keep, as deep as it is, instead of failing", async () => {
        const cartId = await openBag(api, shop);
        const save = (body: object) =>
          refusedWith(api.post(`/store/carts/${cartId}`, body, shop.store()));
        for (const body of [
          { email: "mona\u0000@example.com" },
          { shipping_address: { city: "Smo\u0000uha" } },
          { shipping_address: { metadata: { landmark: "The \u001b club" } } },
          { shipping_address: { metadata: { "land\u0000mark": "The club" } } },
        ]) {
          expect(await save(body)).toMatchObject({ status: 400, data: { code: "invalid" } });
        }
        // A pasted tab or a new line is no harm.
        const address = { shipping_address: { address_1: "Fawzy\tMoaz\nStreet" } };
        expect(await statusOf(api.post(`/store/carts/${cartId}`, address, shop.store()))).toBe(200);
      });
    });

    describe("tries", () => {
      it("a bag gets 10 tries in 10 minutes; the 11th is refused, even a good code", async () => {
        await insideOneWindow();
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        const cartId = await bagWith(variantId);
        for (let i = 0; i < 10; i += 1) {
          expect((await refusedWith(applyCode(api, shop, cartId, "NOPE"))).status).toBe(400);
        }
        expect(await refusedWith(applyCode(api, shop, cartId, "SHOWROOM10"))).toMatchObject({
          status: 429,
          data: { code: "too_many_tries" },
        });
        expect((await checkBag(api, shop, cartId)).code).toBeNull();
      });

      it("one address gets 50 tries in 10 minutes, whatever the bag", async () => {
        await insideOneWindow();
        const { variantId } = await addPriced(api, shop, "Oak table", 30_000);
        for (let bag = 0; bag < 5; bag += 1) {
          const cartId = await bagWith(variantId);
          for (let i = 0; i < 10; i += 1) {
            await refusedWith(applyCode(api, shop, cartId, "NOPE", "203.0.113.7"));
          }
        }
        const cartId = await bagWith(variantId);
        expect(
          await refusedWith(applyCode(api, shop, cartId, "SHOWROOM10", "203.0.113.7")),
        ).toMatchObject({ status: 429, data: { code: "too_many_tries" } });
        expect((await applyCode(api, shop, cartId, "SHOWROOM10")).data.code).toBe("SHOWROOM10");
      });
    });
  },
});
