import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import {
  ContainerRegistrationKeys,
  getVariantAvailability,
  Modules,
} from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { ORDER_TERMS } from "../../src/lib/order-terms";
import {
  addCode,
  addLine,
  addOffer,
  addPriced,
  addSized,
  applyCode,
  addStocked,
  checkBag,
  fillDetails,
  type HttpClient,
  medusaTotals,
  MONA,
  openBag,
  openShop,
  orderPage,
  placeBag,
  type PlacedAnswer,
  productBody,
  readyBag,
  refusedWith,
  ruleIds,
  setFees,
  type Shop,
  insideOneWindow,
  addMade,
  progressOf,
  setLeadTime,
  setStock,
  whileRefused,
} from "../helpers";

// T037: POST /store/carts/:id/place (contracts/store-api.md "Checkout", research R7, R8,
// contracts/pricing.md examples 1 and 2): exactly one real order, checked again when it is placed.
jest.setTimeout(300_000);

interface OrderRecord {
  id: string;
  display_id: number;
  email: string;
  total: number;
  tax_total: number;
  shipping_total: number;
  metadata: Record<string, unknown> | null;
  shipping_address: {
    first_name: string;
    last_name: string | null;
    phone: string;
    country_code: string;
    province: string;
    city: string;
    address_1: string;
    metadata: Record<string, unknown> | null;
  };
  items: {
    variant_id: string;
    unit_price: number;
    quantity: number;
    metadata: Record<string, unknown> | null;
  }[];
  shipping_methods: { amount: number }[];
  payment_collections: { status: string; payments: { captured_at: string | null }[] }[];
}

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "total",
  "tax_total",
  "shipping_total",
  "metadata",
  "shipping_address.*",
  "items.variant_id",
  "items.unit_price",
  "items.quantity",
  "items.metadata",
  "shipping_methods.amount",
  "payment_collections.status",
  "payment_collections.payments.captured_at",
];

/** The exact VAT of a total, as Medusa's tax lines keep it (contracts/pricing.md amount 8). */
const exactVat = (total: number) => (total * 14) / 114;

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: { productId: string; variantId: string };

    // Medusa answers an order's amounts as its big numbers; read as JSON, as the routes answer
    // them, they are plain numbers.
    const order = async (id: string): Promise<OrderRecord> => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({ entity: "order", fields: ORDER_FIELDS, filters: { id } });
      const records = JSON.parse(JSON.stringify(data)) as unknown[];
      return (records as OrderRecord[])[0] as OrderRecord;
    };
    const orderCount = async () =>
      (await getContainer().resolve(Modules.ORDER).listOrders({}, { take: null })).length;
    const placed = async (cartId: string, total: number, locale = "en"): Promise<PlacedAnswer> =>
      (await placeBag(api, shop, cartId, total, locale)).data;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      // Made to order: tracked with no stock, orderable without it (002's default).
      sofa = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      await setFees(api, shop, { "eg-alx": 1_500, "eg-gz": 0 });
    });

    describe("an order placed", () => {
      it("is pricing example 1: the sofa to Alexandria, 69,500 with its exact VAT", async () => {
        const { cartId, bag } = await readyBag(api, shop, sofa.variantId);
        expect(bag.total).toBe(69_500);
        const answer = await placed(cartId, 69_500, "ar");

        const record = await order(answer.orderId);
        expect(answer.number).toBe(record.display_id);
        expect(record.total).toBe(69_500);
        expect(record.shipping_total).toBe(1_500);
        expect(record.tax_total).toBeCloseTo(exactVat(69_500), 2);
        expect(record.email).toBe("mona@example.com");
        expect(record.items).toMatchObject([
          { variant_id: sofa.variantId, unit_price: 68_000, quantity: 1 },
        ]);
        // D17: every part of the address, the mobile in E.164.
        expect(record.shipping_address).toMatchObject({
          first_name: "Mona Hassan",
          phone: "+201012345678",
          country_code: "eg",
          province: "eg-alx",
          city: "Smouha",
          address_1: "Fawzy Moaz Street",
          metadata: {
            building: "12",
            floor: "4",
            apartment: "8",
            landmark: "Opposite Smouha Club",
          },
        });
        // D25 and D21: the checkout's language, and only the SHA-256 of the page's key. Feature 006,
        // D46: the wording of the terms and returns policy it was placed under.
        expect(record.metadata).toEqual({
          locale: "ar",
          terms: Object.fromEntries(
            ORDER_TERMS.map((part) => [part, expect.stringMatching(/^contv_/)]),
          ),
          page_key_hash: createHash("sha256").update(answer.pageKey).digest("hex"),
        });
        expect(answer.pageKey).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(JSON.stringify(record)).not.toContain(answer.pageKey);

        // Cash on delivery: authorized, not captured.
        // One collection with one payment (Medusa answers their ids too).
        expect(record.payment_collections).toMatchObject([
          { status: "authorized", payments: [{ captured_at: null }] },
        ]);
      });

      it("is pricing example 2: the custom sofa 242 × 100 × 85 cm, 85,158", async () => {
        const custom = await addSized(api, shop, "Siwa sofa", [
          {
            options: { Size: "220 cm" },
            sides: { length: 220, width: 95, height: 80 },
            price: 68_000,
          },
        ]);
        await api.post(
          `/admin/products/${custom.id}/custom-size-rule`,
          { rule_id: (await ruleIds(api, shop)).Sofa },
          shop.admin,
        );
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, custom.variants["220 cm"] as string, {
          custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
        });
        await fillDetails(api, shop, cartId);
        expect((await checkBag(api, shop, cartId)).total).toBe(85_158);

        const record = await order((await placed(cartId, 85_158)).orderId);
        expect(record.total).toBe(85_158);
        expect(record.tax_total).toBeCloseTo(exactVat(85_158), 2);
        expect(record.items[0]?.unit_price).toBe(83_658);
        expect(record.items[0]?.metadata).toMatchObject({
          custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
        });
        expect(record.metadata?.locale).toBe("en");
      });

      it("reserves a ready piece's stock and takes a made-to-order piece without stock", async () => {
        const ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, ready.variantId);
        await addLine(api, shop, cartId, sofa.variantId);
        await fillDetails(api, shop, cartId);
        const { total } = await checkBag(api, shop, cartId);
        await placed(cartId, total);

        const available = await getVariantAvailability(
          getContainer().resolve(ContainerRegistrationKeys.QUERY),
          { variant_ids: [ready.variantId], sales_channel_id: shop.channelId },
        );
        expect(available[ready.variantId]?.availability).toBe(1);
      });

      it("takes a made-to-order piece whose stock was never set: its record at the Workshop is made with none", async () => {
        // As a piece made in the admin without typing any stock: tracked, orderable without stock
        // (variant-defaults.ts), and no stock record at the Workshop.
        const { data } = await api.post<{ product: { variants: { id: string }[] } }>(
          "/admin/products",
          productBody(shop, {
            title: "Siwa bench",
            variants: [
              {
                title: "220 cm",
                options: { Size: "220 cm" },
                manage_inventory: true,
                prices: [{ currency_code: "egp", amount: 21_000 }],
              },
            ],
          }),
          shop.admin,
        );
        const variantId = (data.product.variants[0] as { id: string }).id;
        const query = getContainer().resolve(ContainerRegistrationKeys.QUERY);
        const levels = async () => {
          const { data: variants } = await query.graph({
            entity: "product_variant",
            fields: [
              "inventory_items.inventory.location_levels.location_id",
              "inventory_items.inventory.location_levels.stocked_quantity",
              "inventory_items.inventory.location_levels.reserved_quantity",
            ],
            filters: { id: variantId },
          });
          const [variant] = JSON.parse(JSON.stringify(variants)) as {
            inventory_items: { inventory: { location_levels: object[] } }[];
          }[];
          return variant?.inventory_items[0]?.inventory.location_levels;
        };
        expect(await levels()).toEqual([]);
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, variantId);
        await addLine(api, shop, cartId, sofa.variantId);
        await fillDetails(api, shop, cartId);
        const { total } = await checkBag(api, shop, cartId);
        const { orderId } = await placed(cartId, total);

        expect((await order(orderId)).items.map((item) => item.variant_id).sort()).toEqual(
          [variantId, sofa.variantId].sort(),
        );
        const { data: locations } = await api.get<{ stock_locations: { id: string }[] }>(
          "/admin/stock-locations",
          shop.admin,
        );
        expect(await levels()).toEqual([
          {
            location_id: locations.stock_locations[0]?.id,
            stocked_quantity: 0,
            reserved_quantity: 1,
          },
        ]);
      });

      it("keeps what the shopper was told of each piece, whatever changes later (D39, FR-003)", async () => {
        await setLeadTime(api, shop, sofa.productId, 6);
        const ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: true });
        await setLeadTime(api, shop, ready.productId, 9);
        const bench = await addMade(api, shop, "Siwa bench", 21_000, null);
        const cartId = await openBag(api, shop);
        for (const { variantId } of [ready, sofa, bench]) {
          await addLine(api, shop, cartId, variantId);
        }
        await fillDetails(api, shop, cartId);
        const { total } = await checkBag(api, shop, cartId);
        const { orderId } = await placed(cartId, total);

        const now = await progressOf(getContainer(), orderId);
        const due = new Date(Date.parse(`${egyptDay(new Date())}T00:00:00Z`) + 42 * 86_400_000);
        expect(now).toMatchObject({
          row: {
            stage: "placed",
            has_made_to_order: true,
            due_day: due.toISOString().slice(0, 10),
          },
          told: {
            "Nile sofa": [true, 6],
            "Aswan armchair": [false, null],
            // A product with no lead time says none.
            "Siwa bench": [true, null],
          },
        });
        // The sofa comes into stock, the armchair goes out of it, and both lead times change.
        await setStock(api, shop, sofa.productId, sofa.variantId, 5);
        await setStock(api, shop, ready.productId, ready.variantId, 1);
        await setLeadTime(api, shop, sofa.productId, 2);
        await api.post(
          `/admin/products/${ready.productId}/detail`,
          { sold_as: "from_stock" },
          shop.admin,
        );
        expect(await progressOf(getContainer(), orderId)).toEqual(now);
      });

      it("has no due day and nothing to make with every piece from stock", async () => {
        const ready = await addPriced(api, shop, "Aswan armchair", 12_000);
        const { cartId, bag } = await readyBag(api, shop, ready.variantId);
        const { orderId } = await placed(cartId, bag.total);
        expect(await progressOf(getContainer(), orderId)).toMatchObject({
          row: { stage: "placed", has_made_to_order: false, due_day: null },
          told: { "Aswan armchair": [false, null] },
        });
      });

      it.each([
        "order_progress",
        // The link between them: a row without its order would stand in the workshop's list.
        "order_order_order_progress_order_progress",
      ])(
        "makes no order when its row can't be written (%s), and one once it can",
        async (table) => {
          const { cartId } = await readyBag(api, shop, sofa.variantId);
          await whileRefused(getContainer(), { table, on: "INSERT" }, async () => {
            await expect(placed(cartId, 69_500)).rejects.toThrow("500");
          });
          expect(await orderCount()).toBe(0);
          const { orderId } = await placed(cartId, 69_500);
          expect((await progressOf(getContainer(), orderId)).row).toMatchObject({
            stage: "placed",
          });
          expect(await orderCount()).toBe(1);
          const workshop = await api.get<{ orders: { id: string }[] }>(
            "/admin/workshop",
            shop.admin,
          );
          expect(workshop.data.orders.map(({ id }) => id)).toEqual([orderId]);
        },
      );

      it("empties the bag: the same bag is not found by the bag check any more", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        await placed(cartId, 69_500);
        const answer = await refusedWith(
          api.post(`/store/carts/${cartId}/check`, {}, shop.store()),
        );
        expect(answer).toMatchObject({ status: 404, data: { code: "no_bag" } });
      });
    });

    describe("exactly one order (SC-004)", () => {
      it("sent twice, answers the same order and its key", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const first = await placed(cartId, 69_500);
        const second = await placed(cartId, 69_500);
        expect(second).toEqual(first);
        expect(await orderCount()).toBe(1);
      });

      it("sent twice at once, makes one order", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const answers = await Promise.all([placed(cartId, 69_500), placed(cartId, 69_500)]);
        expect(answers[1]).toEqual(answers[0]);
        expect(await orderCount()).toBe(1);
      });
    });

    describe("refused, nothing placed", () => {
      const refusedPlace = async (cartId: string, total: number) =>
        refusedWith(placeBag(api, shop, cartId, total));

      it("a total that changed: 409 changed, with the new bag", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        await api.post(
          `/admin/products/${sofa.productId}/variants/${sofa.variantId}`,
          { prices: [{ currency_code: "egp", amount: 69_000 }] },
          shop.admin,
        );
        const answer = await refusedPlace(cartId, 69_500);
        expect(answer.status).toBe(409);
        expect(answer.data.code).toBe("changed");
        expect(answer.data.bag).toMatchObject({ total: 70_500, vat: 8_658 });
        expect(await orderCount()).toBe(0);
        // Placed again with the new total, it goes through.
        expect((await placed(cartId, 70_500)).number).toBeGreaterThan(0);
      });

      it("a fee changed after it was chosen: 409 changed; a placed order keeps its fee", async () => {
        const first = await readyBag(api, shop, sofa.variantId);
        const kept = await placed(first.cartId, 69_500);
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        await setFees(api, shop, { "eg-alx": 1_800 });

        const answer = await refusedPlace(cartId, 69_500);
        expect(answer).toMatchObject({ status: 409, data: { code: "changed" } });
        expect(answer.data.bag?.delivery?.fee).toBe(1_800);
        expect((await order(kept.orderId)).shipping_methods).toEqual([{ amount: 1_500 }]);
      });

      it("a piece that can no longer be ordered: 409 unavailable", async () => {
        const oneOff = await addStocked(api, shop, "Karnak sideboard", {
          stock: 1,
          backorder: false,
        });
        const { cartId } = await readyBag(api, shop, oneOff.variantId);
        await api.post(`/admin/products/${oneOff.productId}`, { status: "draft" }, shop.admin);
        const answer = await refusedPlace(cartId, 69_500);
        expect(answer).toMatchObject({ status: 409, data: { code: "unavailable" } });
        expect(await orderCount()).toBe(0);
      });

      it.each([
        ["name", { shipping_address: { first_name: "M" } }],
        ["mobile", { shipping_address: { phone: "12345" } }],
        ["governorate", { shipping_address: { province: "eg-xx" } }],
        ["city", { shipping_address: { city: "  " } }],
        ["street", { shipping_address: { address_1: "" } }],
        [
          "building",
          {
            shipping_address: {
              metadata: { building: "", floor: "", apartment: "", landmark: "" },
            },
          },
        ],
        [
          "landmark",
          {
            shipping_address: {
              metadata: { building: "12", floor: "", apartment: "", landmark: "x".repeat(101) },
            },
          },
        ],
      ])("a wrong or missing %s: 400 details naming it", async (field, changes) => {
        const { cartId } = await readyBag(api, shop, sofa.variantId, changes);
        const answer = await refusedPlace(cartId, 69_500);
        expect(answer).toMatchObject({ status: 400, data: { code: "details", fields: [field] } });
        expect(await orderCount()).toBe(0);
      });

      // Medusa refuses to save a wrong email on the bag, so the one way to miss it is to save none.
      it("a bag saved without an email: 400 details naming it", async () => {
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, sofa.variantId);
        await api.post(
          `/store/carts/${cartId}`,
          { shipping_address: MONA.shipping_address },
          shop.store(),
        );
        const answer = await refusedPlace(cartId, 69_500);
        expect(answer).toMatchObject({ status: 400, data: { code: "details", fields: ["email"] } });
      });

      it("a bag without details: 400 details naming every one", async () => {
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, sofa.variantId);
        const answer = await refusedPlace(cartId, 68_000);
        expect(answer.data).toMatchObject({
          code: "details",
          fields: ["name", "mobile", "email", "governorate", "city", "street", "building"],
        });
      });

      it("a governorate without a fee: 400 no_delivery", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId, {
          shipping_address: { province: "eg-lx" },
        });
        const answer = await refusedPlace(cartId, 68_000);
        expect(answer).toMatchObject({ status: 400, data: { code: "no_delivery" } });
      });

      it("the 11th order from one address in an hour: 429 too_many", async () => {
        await insideOneWindow();
        const from = { "x-forwarded-for": "203.0.113.7" };
        for (let n = 0; n < 10; n++) {
          const { cartId } = await readyBag(api, shop, sofa.variantId);
          await placeBag(api, shop, cartId, 69_500, "en", from);
        }
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const answer = await refusedWith(placeBag(api, shop, cartId, 69_500, "en", from));
        expect(answer).toMatchObject({ status: 429, data: { code: "too_many" } });
        expect(await orderCount()).toBe(10);
        // Another address may still order.
        await placeBag(api, shop, cartId, 69_500, "en", { "x-forwarded-for": "203.0.113.8" });
        expect(await orderCount()).toBe(11);
      });

      it("a shop whose channel has lost its stock location: Medusa's own 404, nothing placed", async () => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const { data } = await api.get<{ stock_locations: { id: string }[] }>(
          "/admin/stock-locations",
          shop.admin,
        );
        const workshop = data.stock_locations[0]?.id as string;
        await api.post(
          `/admin/stock-locations/${workshop}/sales-channels`,
          { remove: [shop.channelId] },
          shop.admin,
        );
        // Placing gives no stock record without a location: Medusa refuses the order itself.
        const answer = await refusedWith(placeBag(api, shop, cartId, 69_500));
        expect(answer).toMatchObject({ status: 404, data: { type: "not_found" } });
        expect(await orderCount()).toBe(0);
      });

      it("a bag that does not exist: 404 no_bag", async () => {
        const answer = await refusedWith(placeBag(api, shop, "cart_unknown", 69_500));
        expect(answer).toMatchObject({ status: 404, data: { code: "no_bag" } });
      });

      it.each([
        ["no total", { locale: "en" }],
        ["a total with piasters", { expected_total: 69_500.5, locale: "en" }],
        ["another language", { expected_total: 69_500, locale: "fr" }],
      ])("a body with %s: 400 invalid", async (_, body) => {
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const answer = await refusedWith(
          api.post(`/store/carts/${cartId}/place`, body, shop.store()),
        );
        expect(answer).toMatchObject({ status: 400, data: { code: "invalid" } });
      });
    });

    it("ignores amounts in the body (SC-003)", async () => {
      const { cartId } = await readyBag(api, shop, sofa.variantId);
      const { data } = await api.post<PlacedAnswer>(
        `/store/carts/${cartId}/place`,
        { expected_total: 69_500, locale: "en", total: 1, unit_price: 1, fee: 0, delivery_fee: 0 },
        shop.store(),
      );
      const record = await order(data.orderId);
      expect(record.total).toBe(69_500);
      expect(record.items[0]?.unit_price).toBe(68_000);
    });

    // T091: the order keeps the code and its amount, or the offer and the fee it waived (FR-029,
    // FR-047); a code's uses count placed orders only (FR-032).
    describe("with a code or a free-delivery offer", () => {
      it("keeps the code and its whole-pound discount: Medusa's total is the bag's", async () => {
        await addCode(api, shop, "SHOWROOM10");
        const { cartId } = await readyBag(api, shop, sofa.variantId);
        const bag = (await applyCode(api, shop, cartId, "SHOWROOM10")).data;
        expect(bag.total).toBe(68_000 - 6_800 + 1_500);
        const placedOrder = await placed(cartId, bag.total);
        const record = await order(placedOrder.orderId);
        expect(record.total).toBe(62_700);
        // The bag's own code (D27) stays with the bag: the order keeps its discount.
        expect(Object.keys(record.metadata ?? {}).sort()).toEqual([
          "locale",
          "page_key_hash",
          "terms",
        ]);
        expect(await orderPage(api, shop, placedOrder)).toMatchObject({
          pieces: 68_000,
          coupon: { code: "SHOWROOM10", discount: 6_800 },
          deliveryFee: 1_500,
          deliveryWaived: false,
          total: 62_700,
          payment: { stillToPay: 62_700 },
        });
      });

      it("keeps the fee a free-delivery offer waived", async () => {
        const textiles = (
          await api.get<{ product_categories: { id: string }[] }>(
            "/admin/product-categories?handle=textiles&fields=id",
            shop.admin,
          )
        ).data.product_categories[0]?.id as string;
        await addOffer(api, shop, {
          name: "Textiles from 5,000",
          minOrder: 5_000,
          categoryIds: [textiles],
        });
        const throws = await addPriced(api, shop, "Wool throw", 6_200, {
          categories: [{ id: textiles }],
        });
        const { cartId, bag } = await readyBag(api, shop, throws.variantId);
        expect(bag.total).toBe(6_200);
        const placedOrder = await placed(cartId, bag.total);
        const record = await order(placedOrder.orderId);
        expect(record).toMatchObject({ total: 6_200, shipping_total: 0 });
        expect(await orderPage(api, shop, placedOrder)).toMatchObject({
          coupon: null,
          deliveryFee: 1_500,
          deliveryWaived: true,
          total: 6_200,
        });
      });

      it("counts a use on placing only: ONCE is then used up", async () => {
        await addCode(api, shop, "ONCE", { kind: "amount", value: 500, limit: 1 });
        const uses = async () =>
          (
            await api.get<{ codes: { code: string; used: number; status: string }[] }>(
              "/admin/coupon-codes",
              shop.admin,
            )
          ).data.codes[0];
        const first = await readyBag(api, shop, sofa.variantId);
        const second = await readyBag(api, shop, sofa.variantId);
        const { total } = (await applyCode(api, shop, first.cartId, "ONCE")).data;
        await applyCode(api, shop, second.cartId, "ONCE");
        expect(await uses()).toMatchObject({ used: 0, status: "active" });
        await placed(first.cartId, total);
        expect(await uses()).toMatchObject({ used: 1, status: "used_up" });
        // The other bag loses it at checkout, and a new one is refused.
        expect(await checkBag(api, shop, second.cartId)).toMatchObject({
          coupon: null,
          total: 69_500,
        });
        const third = await readyBag(api, shop, sofa.variantId);
        expect(await refusedWith(applyCode(api, shop, third.cartId, "ONCE"))).toMatchObject({
          status: 400,
          data: { code: "used_up" },
        });
      });

      // Review of PR #34, finding 6.
      it("two bags placed at once with its last use: one order; the other is told it is used up", async () => {
        await addCode(api, shop, "ONCE", { kind: "amount", value: 500, limit: 1 });
        const bags = [
          await readyBag(api, shop, sofa.variantId),
          await readyBag(api, shop, sofa.variantId),
        ];
        const totals: number[] = [];
        for (const { cartId } of bags) {
          totals.push((await applyCode(api, shop, cartId, "ONCE")).data.total);
        }
        // Placed or refused, each answer's status and body.
        const answers = await Promise.all(
          bags.map(({ cartId }, i) =>
            placeBag(api, shop, cartId, totals[i] as number).then(
              ({ status, data }) => ({ status, data }),
              (error: unknown) =>
                (error as { response: { status: number; data: unknown } }).response,
            ),
          ),
        );
        expect(answers.map((answer) => answer.status).sort()).toEqual([200, 409]);
        expect(answers.find((answer) => answer.status === 409)?.data).toMatchObject({
          code: "changed",
          bag: { coupon: null, codeRemoved: { code: "ONCE", reason: "used_up" }, total: 69_500 },
        });
      });
    });

    // Review of PR #34, finding 4: what Medusa would charge is checked against the bag.
    it("a discount Medusa adds that the bag does not know: nothing placed", async () => {
      await api.post(
        "/admin/promotions",
        {
          code: "AUTO1000",
          type: "standard",
          status: "active",
          is_automatic: true,
          application_method: {
            type: "fixed",
            target_type: "order",
            allocation: "across",
            value: 1_000,
            currency_code: "egp",
          },
        },
        shop.admin,
      );
      const { cartId } = await readyBag(api, shop, sofa.variantId);
      const bag = await checkBag(api, shop, cartId);
      expect(bag.total).toBe(69_500);
      expect((await medusaTotals(api, shop, cartId)).total).not.toBe(69_500);
      expect((await refusedWith(placeBag(api, shop, cartId, bag.total))).status).toBe(500);
      const { data } = await api.get<{ orders: unknown[] }>("/admin/orders?fields=id", shop.admin);
      expect(data.orders).toEqual([]);
    });
  },
});
