import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  addCode,
  addLine,
  addOffer,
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
  refusedWith,
  setFees,
  type Shop,
  single,
} from "../helpers";

// T090: free-delivery offers (FR-047, research R19, contracts/pricing.md examples 11 to 14): the
// bag check applies an offer when every condition holds and takes it off when one stops; Medusa
// then waives the fee as a 100% discount on the delivery.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let textiles: string;
    let mattresses: string;
    let furniture: string;

    const categoryId = async (handle: string) =>
      single(
        (
          await api.get<{ product_categories: { id: string }[] }>(
            `/admin/product-categories?handle=${handle}&fields=id`,
            shop.admin,
          )
        ).data.product_categories,
      ).id;
    const pieceIn = async (title: string, price: number, category: string) =>
      (await addPriced(api, shop, title, price, { categories: [{ id: category }] })).variantId;
    /** A bag of these pieces with Mona's details, to Alexandria unless changed. */
    const bagTo = async (variantIds: string[], province = "eg-alx") => {
      const cartId = await openBag(api, shop);
      for (const variantId of variantIds) await addLine(api, shop, cartId, variantId);
      await fillDetails(api, shop, cartId, { shipping_address: { province } });
      return cartId;
    };
    /** The codes of the discounts on the bag's delivery. */
    const delivery = async (cartId: string) =>
      (await adjustmentsOf(getContainer(), cartId)).delivery.map((adjustment) => adjustment.code);

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 1_000, "eg-dk": 0 });
      textiles = await categoryId("textiles");
      mattresses = await categoryId("mattresses");
      furniture = await categoryId("furniture");
    });

    describe("Textiles from 5,000", () => {
      let throws: string;
      let cushions: string;

      beforeEach(async () => {
        await addOffer(api, shop, {
          name: "Textiles from 5,000",
          minOrder: 5_000,
          categoryIds: [textiles],
        });
        throws = await pieceIn("Wool throw", 3_700, textiles);
        cushions = await pieceIn("Linen cushions", 2_500, textiles);
      });

      it("example 11: throws and cushions of EGP 6,200 go free; the fee is kept, crossed out", async () => {
        const cartId = await bagTo([throws, cushions]);
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          pieces: 6_200,
          delivery: { governorate: "eg-alx", fee: 1_500, waivedBy: "OFFER-1" },
          total: 6_200,
          vat: 761,
        });
        expect(await delivery(cartId)).toEqual(["OFFER-1"]);
        // Medusa keeps the discount without VAT, and its totals waive the whole fee.
        expect(await medusaTotals(api, shop, cartId)).toMatchObject({
          shipping_total: 0,
          discount_total: 1_500,
          total: 6_200,
        });
      });

      it("example 12: adding a sofa brings the fee back", async () => {
        const cartId = await bagTo([throws, cushions]);
        const sofa = await pieceIn("Nile sofa", 67_200, furniture);
        const bag = await addLine(api, shop, cartId, sofa);
        expect(bag).toMatchObject({
          delivery: { fee: 1_500, waivedBy: null },
          total: 74_900,
        });
        expect(await delivery(cartId)).toEqual([]);
      });

      it("a sub-category is covered by its category", async () => {
        const pillows = (
          await api.post<{ product_category: { id: string } }>(
            "/admin/product-categories",
            { name: "Pillows", handle: "pillows", parent_category_id: textiles, is_active: true },
            shop.admin,
          )
        ).data.product_category.id;
        const pillow = await pieceIn("Down pillow", 5_000, pillows);
        expect((await checkBag(api, shop, await bagTo([pillow]))).delivery?.waivedBy).toBe(
          "OFFER-1",
        );
      });

      it("before a governorate there is no fee to waive", async () => {
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, throws);
        await addLine(api, shop, cartId, cushions);
        expect(await checkBag(api, shop, cartId)).toMatchObject({ delivery: null, total: 6_200 });
      });

      it("a governorate whose fee is 0 has nothing to waive", async () => {
        expect(
          (await checkBag(api, shop, await bagTo([throws, cushions], "eg-dk"))).delivery,
        ).toEqual({ governorate: "eg-dk", fee: 0, waivedBy: null });
      });

      it("taking the shopper's code off keeps the offer", async () => {
        await addCode(api, shop, "SHOWROOM10");
        const cartId = await bagTo([throws, cushions]);
        await applyCode(api, shop, cartId, "SHOWROOM10");
        const { data } = await api.delete<{ delivery: { waivedBy: string | null } }>(
          `/store/carts/${cartId}/coupon`,
          shop.store(),
        );
        expect(data.delivery.waivedBy).toBe("OFFER-1");
      });

      it("an offer that stops before placing: 409 changed with the fee back", async () => {
        const cartId = await bagTo([throws, cushions]);
        const { total } = await checkBag(api, shop, cartId);
        const offerId = single(
          (await api.get<{ offers: { id: string }[] }>("/admin/delivery-offers", shop.admin)).data
            .offers,
        ).id;
        await api.post(`/admin/delivery-offers/${offerId}/end`, {}, shop.admin);
        expect(await refusedWith(placeBag(api, shop, cartId, total))).toMatchObject({
          status: 409,
          data: { code: "changed", bag: { total: 7_700, delivery: { waivedBy: null } } },
        });
      });

      // Review of PR #34, finding 1.
      it("deleted while it waives the fee: the fee comes back, and the bag is placed", async () => {
        const cartId = await bagTo([throws, cushions]);
        expect((await checkBag(api, shop, cartId)).total).toBe(6_200);
        const offerId = single(
          (await api.get<{ offers: { id: string }[] }>("/admin/delivery-offers", shop.admin)).data
            .offers,
        ).id;
        await api.delete(`/admin/delivery-offers/${offerId}`, shop.admin);
        const bag = await checkBag(api, shop, cartId);
        expect(bag).toMatchObject({ delivery: { waivedBy: null }, total: 7_700 });
        expect(await delivery(cartId)).toEqual([]);
        expect((await medusaTotals(api, shop, cartId)).total).toBe(7_700);
        expect((await placeBag(api, shop, cartId, bag.total)).status).toBe(200);
      });

      it("several fitting offers waive the fee once, keeping the one applied", async () => {
        const cartId = await bagTo([throws, cushions]);
        await checkBag(api, shop, cartId);
        await addOffer(api, shop, { name: "Free delivery" });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          delivery: { waivedBy: "OFFER-1" },
          total: 6_200,
        });
        expect(await delivery(cartId)).toEqual(["OFFER-1"]);
        expect((await medusaTotals(api, shop, cartId)).total).toBe(6_200);
      });
    });

    it("example 13: a mattress with pillows and 'Mattresses and Textiles from 20,000'", async () => {
      await addOffer(api, shop, {
        name: "Mattresses and Textiles from 20,000",
        minOrder: 20_000,
        categoryIds: [mattresses, textiles],
      });
      const mattress = await pieceIn("Nile mattress", 21_000, mattresses);
      const pillows = await pieceIn("Pillows", 4_800, textiles);
      expect(await checkBag(api, shop, await bagTo([mattress, pillows]))).toMatchObject({
        delivery: { fee: 1_500, waivedBy: "OFFER-1" },
        total: 25_800,
      });
    });

    it("example 14: the minimum counts the pieces after the code's discount", async () => {
      await addOffer(api, shop, { name: "From 50,000", minOrder: 50_000 });
      await addCode(api, shop, "SHOWROOM10");
      const sofa = await pieceIn("Nile sofa", 52_000, furniture);
      const cartId = await bagTo([sofa]);
      expect((await checkBag(api, shop, cartId)).total).toBe(52_000);
      expect((await applyCode(api, shop, cartId, "SHOWROOM10")).data).toMatchObject({
        coupon: { code: "SHOWROOM10", discount: 5_200 },
        delivery: { fee: 1_500, waivedBy: null },
        total: 48_300,
      });
    });

    it("an offer for Giza only: an Alexandria address pays, a Giza one does not", async () => {
      await addOffer(api, shop, { name: "Giza", governorates: ["eg-gz"] });
      const sofa = await pieceIn("Nile sofa", 52_000, furniture);
      const cartId = await bagTo([sofa]);
      expect((await checkBag(api, shop, cartId)).delivery?.waivedBy).toBeNull();
      await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-gz" } });
      expect(await checkBag(api, shop, cartId)).toMatchObject({
        delivery: { governorate: "eg-gz", fee: 1_000, waivedBy: "OFFER-1" },
        total: 52_000,
      });
    });

    it("its dates: one that starts later or has ended does not apply", async () => {
      await addOffer(api, shop, { name: "Next year", startsOn: "2099-01-01" });
      await addOffer(api, shop, { name: "Last year", endsOn: "2026-01-31" });
      const sofa = await pieceIn("Nile sofa", 52_000, furniture);
      expect((await checkBag(api, shop, await bagTo([sofa]))).delivery?.waivedBy).toBeNull();
    });

    describe("an offer with the owner's code", () => {
      let sofa: string;
      let offerId: string;

      beforeEach(async () => {
        offerId = await addOffer(api, shop, {
          name: "Giza free",
          code: "GIZAFREE",
          governorates: ["eg-gz"],
        });
        sofa = await pieceIn("Nile sofa", 52_000, furniture);
      });

      it("never applies by itself", async () => {
        expect(
          (await checkBag(api, shop, await bagTo([sofa], "eg-gz"))).delivery?.waivedBy,
        ).toBeNull();
      });

      it("applied as the shopper's one code, waives the fee when its conditions hold", async () => {
        await addCode(api, shop, "SHOWROOM10");
        const cartId = await bagTo([sofa], "eg-gz");
        await applyCode(api, shop, cartId, "SHOWROOM10");
        expect((await applyCode(api, shop, cartId, "gizafree")).data).toMatchObject({
          code: "GIZAFREE",
          coupon: null,
          delivery: { fee: 1_000, waivedBy: "GIZAFREE" },
          total: 52_000,
        });
      });

      it("applied in the bag before a governorate: kept, the fee to come", async () => {
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, sofa);
        expect((await applyCode(api, shop, cartId, "GIZAFREE")).data).toMatchObject({
          code: "GIZAFREE",
          coupon: null,
          codeRemoved: null,
          delivery: null,
          total: 52_000,
        });
        // D27: the bag keeps it, though Medusa carries no promotion for it yet.
        expect(await delivery(cartId)).toEqual([]);
        await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-gz" } });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          code: "GIZAFREE",
          delivery: { fee: 1_000, waivedBy: "GIZAFREE" },
          total: 52_000,
        });
      });

      it("kept while its conditions do not hold, waiving the fee only while they do", async () => {
        const cartId = await bagTo([sofa]);
        expect((await applyCode(api, shop, cartId, "GIZAFREE")).data).toMatchObject({
          code: "GIZAFREE",
          codeRemoved: null,
          delivery: { fee: 1_500, waivedBy: null },
          total: 53_500,
        });
        await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-gz" } });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          code: "GIZAFREE",
          delivery: { fee: 1_000, waivedBy: "GIZAFREE" },
          total: 52_000,
        });
        await fillDetails(api, shop, cartId, { shipping_address: { province: "eg-alx" } });
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          code: "GIZAFREE",
          codeRemoved: null,
          delivery: { fee: 1_500, waivedBy: null },
          total: 53_500,
        });
        expect(await delivery(cartId)).toEqual([]);
      });

      it("taken off once its offer ends, with the reason, said once", async () => {
        const cartId = await bagTo([sofa]);
        await applyCode(api, shop, cartId, "GIZAFREE");
        await api.post(`/admin/delivery-offers/${offerId}/end`, {}, shop.admin);
        expect(await checkBag(api, shop, cartId)).toMatchObject({
          code: null,
          codeRemoved: { code: "GIZAFREE", reason: "ended", minOrder: null },
        });
        expect((await checkBag(api, shop, cartId)).codeRemoved).toBeNull();
      });

      it("removed by the shopper", async () => {
        const cartId = await bagTo([sofa], "eg-gz");
        await applyCode(api, shop, cartId, "GIZAFREE");
        const { data } = await api.delete<BagViewAnswer>(
          `/store/carts/${cartId}/coupon`,
          shop.store(),
        );
        expect(data).toMatchObject({
          code: null,
          codeRemoved: null,
          delivery: { fee: 1_000, waivedBy: null },
        });
      });
    });
  },
});
