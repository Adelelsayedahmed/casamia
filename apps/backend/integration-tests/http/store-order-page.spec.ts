import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import {
  addLine,
  addPriced,
  addSized,
  addStocked,
  cancelPaid,
  checkBag,
  fillDetails,
  type HttpClient,
  openBag,
  openShop,
  orderPage,
  orderPanel,
  placeBag,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  readyBag,
  recordPayment,
  refusedWith,
  retryRefund,
  setFees,
  type Shop,
  single,
  statusOf,
  addMade,
  deliver,
  moveOrder,
  OWNER_ENV,
  planDelivery,
  setLeadTime,
  startProduction,
  type StageName,
} from "../helpers";
import { usePaymob } from "../paymob";

// T038: the order's private page (contracts/store-api.md "Orders", research R8, D21, FR-024,
// FR-025, SC-009): the order for its link, and the same "not found" for any wrong link.
jest.setTimeout(240_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let placed: PlacedAnswer;
    let productId: string;

    const page = (id: string, key: string, locale?: string) =>
      api.get<Record<string, unknown>>(`/store/order-pages/${id}/${key}`, shop.store(locale));

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const sofa = await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true });
      productId = sofa.productId;
      await api.post(`/admin/products/${productId}/detail`, { lead_time_weeks: 6 }, shop.admin);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const { cartId } = await readyBag(api, shop, sofa.variantId);
      placed = (await placeBag(api, shop, cartId, 69_500, "ar")).data;
    });

    it("answers the order for its link (OrderView)", async () => {
      const { data, status } = await page(placed.orderId, placed.pageKey);
      expect(status).toBe(200);
      expect(data).toEqual({
        number: placed.number,
        placedAt: expect.any(String),
        locale: "ar",
        status: "placed",
        statusAt: null,
        // Feature 005 (contracts/store-api.md): its way to the customer.
        steps: [
          { key: "placed", state: "now", on: expect.any(String) },
          { key: "in_production", state: "next", on: null },
          { key: "ready", state: "next", on: null },
          { key: "delivered", state: "next", on: null },
        ],
        together: null,
        delivery: null,
        cancelRequest: null,
        // Nothing to return before it is delivered.
        returns: { offer: null, requests: [] },
        lines: [
          {
            // What a return names (feature 005 phase 6).
            id: expect.stringMatching(/^ordli_/),
            productId,
            handle: "nile-sofa",
            title: "Nile sofa",
            thumbnail: "http://localhost:9000/static/nile.jpg",
            options: [{ name: "Size", value: "220 cm" }],
            customSize: null,
            quantity: 1,
            unitPrice: 68_000,
            lineTotal: 68_000,
            madeToOrder: true,
            leadTimeWeeks: 6,
            review: null,
          },
        ],
        contact: { name: "Mona Hassan", mobile: "+201012345678", email: "mona@example.com" },
        address: {
          governorate: "eg-alx",
          city: "Smouha",
          street: "Fawzy Moaz Street",
          building: "12",
          floor: "4",
          apartment: "8",
          landmark: "Opposite Smouha Club",
        },
        pieces: 68_000,
        coupon: null,
        deliveryFee: 1_500,
        deliveryWaived: false,
        total: 69_500,
        vat: 8_535,
        // Feature 004 (contracts/store-api.md `OrderPayment`, phase 1): nothing paid yet.
        payment: {
          method: "cash_on_delivery",
          payments: [],
          paid: 0,
          stillToPay: 69_500,
          refunds: [],
          refunded: 0,
          kept: null,
          request: null,
        },
      });
    });

    // T034 (feature 005, US1, FR-011).
    describe("the order's way to the customer", () => {
      const today = new Date().toISOString().slice(0, 10);
      const steps = async (order: PlacedAnswer) =>
        (await orderPage(api, shop, order)).steps.map(
          ({ key, state, on }) => `${key} ${state}${on === null ? "" : ` ${on.slice(0, 10)}`}`,
        );
      const move = (order: PlacedAnswer, from: StageName, to: StageName) =>
        moveOrder(api, shop.admin, order.orderId, [from, to]);

      it("follows the stages, with quality check shown as in production", async () => {
        await move(placed, "placed", "in_production");
        const making = [
          `placed done ${today}`,
          `in_production now ${today}`,
          "ready next",
          "delivered next",
        ];
        expect(await steps(placed)).toEqual(making);
        await move(placed, "in_production", "quality_check");
        expect(await steps(placed)).toEqual(making);
        await move(placed, "quality_check", "ready");
        expect(await steps(placed)).toEqual([
          `placed done ${today}`,
          `in_production done ${today}`,
          `ready now ${today}`,
          "delivered next",
        ]);
        await move(placed, "ready", "in_production");
        expect(await steps(placed)).toEqual(making);
        await deliver(api, shop, placed.orderId);
        expect(await orderPage(api, shop, placed)).toMatchObject({ status: "delivered" });
        expect(await steps(placed)).toEqual([
          `placed done ${today}`,
          `in_production done ${today}`,
          `ready done ${today}`,
          `delivered now ${today}`,
        ]);
      });

      it("ends at cancelled", async () => {
        await cancelPaid(api, shop, placed.orderId);
        expect(await steps(placed)).toEqual([`placed done ${today}`, `cancelled now ${today}`]);
      });

      it("has no production with everything from stock", async () => {
        const order = await placeLines(api, shop, [
          await addPriced(api, shop, "Aswan armchair", 12_000),
        ]);
        expect(await steps(order)).toEqual([`placed now ${today}`, "ready next", "delivered next"]);
      });

      it("says pieces of both kinds arrive together, until the order ends", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const bench = await addMade(api, shop, "Siwa bench", 21_000, 4);
        const order = await placeLines(api, shop, [chair, bench]);
        // As they ordered it, whatever changes later.
        await setLeadTime(api, shop, bench.productId, 9);
        expect((await orderPage(api, shop, order)).together).toEqual({ weeks: 4 });
        await cancelPaid(api, shop, order.orderId);
        expect((await orderPage(api, shop, order)).together).toBeNull();
      });

      // T055 (feature 005, US2, FR-011).
      it("shows the delivery day with its hours and the courier, until the order ends", async () => {
        const day = egyptDay(new Date(Date.now() + 5 * 86_400_000));
        const plan = (body: object) =>
          planDelivery(api, shop.admin, placed.orderId, { day, ...body });
        await plan({
          from: "10:00",
          to: "14:00",
          carrier: "casamia",
          note: "Third floor, no lift",
        });
        const slot = { day, from: "10:00", to: "14:00" };
        expect((await orderPage(api, shop, placed)).delivery).toEqual({ ...slot, courier: null });
        expect((await steps(placed)).at(-1)).toBe(`delivery next ${day}`);

        await plan({ carrier: "courier", courierName: "Bosta", note: "Third floor, no lift" });
        const { data } = await page(placed.orderId, placed.pageKey);
        expect(data.delivery).toEqual({
          ...{ day, from: null, to: null },
          courier: { name: "Bosta", link: null },
        });
        // The driver's note and who set the day are the team's.
        for (const kept of ["Third floor", "carrier", OWNER_ENV.ADMIN_EMAIL]) {
          expect(JSON.stringify(data)).not.toContain(kept);
        }
        await plan({ carrier: "courier", courierLink: "https://bosta.example/track/7" });
        expect((await orderPage(api, shop, placed)).delivery?.courier).toEqual({
          name: null,
          link: "https://bosta.example/track/7",
        });
        await deliver(api, shop, placed.orderId);
        expect((await orderPage(api, shop, placed)).delivery).toBeNull();
        expect((await steps(placed)).at(-1)).toBe(`delivered now ${today}`);
      });

      it("never says who moved it, that it went back, or the day it is due", async () => {
        await move(placed, "placed", "in_production");
        await move(placed, "in_production", "placed");
        const text = JSON.stringify((await page(placed.orderId, placed.pageKey)).data);
        const { progress } = await orderPanel(api, shop, placed.orderId);
        for (const told of [OWNER_ENV.ADMIN_EMAIL, progress.dueDay as string, "late", "stage"]) {
          expect({ told, found: text.includes(told) }).toEqual({ told, found: false });
        }
        expect(await steps(placed)).toEqual([
          `placed now ${today}`,
          "in_production next",
          "ready next",
          "delivered next",
        ]);
      });
    });

    // T020 (feature 004, US5): an order paid online shows its payment, its way and the card's last
    // four digits, and nothing left to pay (money from contracts/money.md).
    it("shows an order paid online with its payment", async () => {
      const sofa = await addStocked(api, shop, "Aswan sofa", { stock: 0, backorder: true });
      const paidOnline = await placePaidOnline(api, shop, paymob, [{ variantId: sofa.variantId }]);
      const { data } = await page(paidOnline.orderId, paidOnline.pageKey);
      expect(data.payment).toEqual({
        method: "online",
        payments: [
          {
            way: "online",
            online: { method: "card", cardLast4: "4242" },
            amount: 69_500,
            paidOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
            removed: false,
          },
        ],
        paid: 69_500,
        stillToPay: 0,
        refunds: [],
        refunded: 0,
        kept: null,
        request: null,
      });
    });

    // T092 (phase 4, US5, FR-024): what went back, one Paymob did not make shown as on its way, and
    // what a cancelled order keeps; the team's own words about it never reach the customer.
    it("shows a cancelled order's refunds and what is kept", async () => {
      const sofa = await addStocked(api, shop, "Aswan sofa", { stock: 0, backorder: true });
      const order = await placePaidOnline(api, shop, paymob, [{ variantId: sofa.variantId }]);
      await startProduction(api, shop, order.orderId);
      await paymob.settings({ refunds: "refuse", refuseMessage: "Card expired" });
      await cancelPaid(api, shop, order.orderId, { kept: 20_850 });
      const refund = {
        way: "paymob",
        online: { method: "card", cardLast4: "4242" },
        amount: 48_650,
        status: "pending",
        at: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      };
      const cancelled = await page(order.orderId, order.pageKey);
      expect(cancelled.data).toMatchObject({ status: "cancelled" });
      expect(cancelled.data.payment).toEqual({
        method: "online",
        payments: [expect.objectContaining({ amount: 69_500, removed: false })],
        refunds: [refund],
        paid: 69_500,
        refunded: 0,
        stillToPay: 0,
        kept: 20_850,
        request: null,
      });
      expect(JSON.stringify(cancelled.data)).not.toContain("Card expired");

      await paymob.settings({ refunds: "succeed" });
      const { id } = single((await orderPanel(api, shop, order.orderId)).money.refunds);
      await retryRefund(api, shop, order.orderId, id);
      expect((await page(order.orderId, order.pageKey)).data.payment).toMatchObject({
        refunds: [{ ...refund, status: "sent" }],
        paid: 69_500,
        refunded: 48_650,
        kept: 20_850,
      });
    });

    // Feature 004 T045 (US5): contracts/money.md examples 6 and 7, as the customer sees them.
    it("shows the payments the team recorded, oldest first, a removed one marked", async () => {
      const sofa = await addPriced(api, shop, "Siwa sofa", 38_500);
      const order = await placeLines(api, shop, [{ variantId: sofa.variantId }]);
      const paidOn = egyptDay(new Date());
      const line = { online: null, paidOn, removed: false };
      await recordPayment(api, shop, order.orderId, { amount: 10_000, note: "Receipt 12" });
      const twice = await recordPayment(api, shop, order.orderId, { amount: 10_000 });
      expect((await orderPage(api, shop, order)).payment).toEqual({
        method: "cash_on_delivery",
        payments: [
          { ...line, way: "cash_showroom", amount: 10_000 },
          { ...line, way: "cash_showroom", amount: 10_000 },
        ],
        paid: 20_000,
        stillToPay: 20_000,
        refunds: [],
        refunded: 0,
        kept: null,
        request: null,
      });

      const mistake = (twice.data.money.payments[1] as { id: string }).id;
      await api.delete(`/admin/orders/${order.orderId}/payments/${mistake}`, shop.admin);
      await recordPayment(api, shop, order.orderId, { amount: 30_000, way: "card_machine" });
      expect((await orderPage(api, shop, order)).payment).toEqual({
        method: "cash_on_delivery",
        payments: [
          { ...line, way: "cash_showroom", amount: 10_000 },
          { ...line, way: "cash_showroom", amount: 10_000, removed: true },
          { ...line, way: "card_machine", amount: 30_000 },
        ],
        paid: 40_000,
        stillToPay: 0,
        refunds: [],
        refunded: 0,
        kept: null,
        request: null,
      });
    });

    it("gives a lead time only to the pieces the workshop makes (FR-017)", async () => {
      const ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
      await api.post(
        `/admin/products/${ready.productId}/detail`,
        { lead_time_weeks: 4 },
        shop.admin,
      );
      // Not tracked: made for each order.
      const untracked = await addSized(api, shop, "Siwa bench", [
        {
          options: { Size: "120 cm" },
          sides: { length: 120, width: 40, height: 45 },
          price: 9_000,
        },
      ]);
      await api.post(`/admin/products/${untracked.id}/detail`, { lead_time_weeks: 3 }, shop.admin);
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, ready.variantId);
      await addLine(api, shop, cartId, untracked.variants["120 cm"] as string);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const order = (await placeBag(api, shop, cartId, total)).data;

      const { data } = await page(order.orderId, order.pageKey);
      expect(
        (data.lines as { title: string; leadTimeWeeks: number | null }[]).map((line) => [
          line.title,
          line.leadTimeWeeks,
        ]),
      ).toEqual([
        ["Aswan armchair", null],
        ["Siwa bench", 3],
      ]);
      expect(data.locale).toBe("en");
    });

    // Adel's pick A (23 Dec 2026, D28): the pieces in the order they went into the bag.
    it("lists the pieces in the order they went into the bag", async () => {
      const cartId = await openBag(api, shop);
      for (const title of ["Siwa bench", "Aswan armchair", "Karnak table", "Dahab lamp"]) {
        const piece = await addStocked(api, shop, title, { stock: 2, backorder: false });
        await addLine(api, shop, cartId, piece.variantId);
      }
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const order = (await placeBag(api, shop, cartId, total)).data;
      const { data } = await page(order.orderId, order.pageKey);
      expect((data.lines as { title: string }[]).map((line) => line.title)).toEqual([
        "Siwa bench",
        "Aswan armchair",
        "Karnak table",
        "Dahab lamp",
      ]);
    });

    it("gives the lead time to an order of pieces that are not tracked alone", async () => {
      const bench = await addSized(api, shop, "Siwa bench", [
        {
          options: { Size: "120 cm" },
          sides: { length: 120, width: 40, height: 45 },
          price: 9_000,
        },
      ]);
      await api.post(`/admin/products/${bench.id}/detail`, { lead_time_weeks: 3 }, shop.admin);
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, bench.variants["120 cm"] as string);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      const order = (await placeBag(api, shop, cartId, total)).data;

      const { data } = await page(order.orderId, order.pageKey);
      expect(
        (data.lines as { title: string; leadTimeWeeks: number | null }[]).map((line) => [
          line.title,
          line.leadTimeWeeks,
        ]),
      ).toEqual([["Siwa bench", 3]]);
    });

    it("is never cached", async () => {
      const { headers } = (await page(placed.orderId, placed.pageKey)) as unknown as {
        headers: Record<string, string>;
      };
      expect(headers["cache-control"]).toBe("no-store");
    });

    it("answers the same 404 for a key with one character changed, a made-up id or key", async () => {
      const last = placed.pageKey.at(-1) === "A" ? "B" : "A";
      const changed = `${placed.pageKey.slice(0, -1)}${last}`;
      const answers = await Promise.all([
        refusedWith(page(placed.orderId, changed)),
        refusedWith(page("order_01JMADEUPMADEUPMADEUPMADE", placed.pageKey)),
        refusedWith(page(placed.orderId, "x".repeat(43))),
        refusedWith(page(placed.orderId, "short")),
      ]);
      for (const answer of answers) {
        expect({ status: answer.status, data: answer.data }).toEqual({
          status: 404,
          data: { code: "not_found", message: "This order was not found" },
        });
      }
    });

    it("needs the publishable key", async () => {
      expect(
        await statusOf(api.get(`/store/order-pages/${placed.orderId}/${placed.pageKey}`)),
      ).toBe(400);
    });

    describe("Medusa's own order route stays closed", () => {
      it("answers 404 for the order's id", async () => {
        expect(await statusOf(api.get(`/store/orders/${placed.orderId}`, shop.store()))).toBe(404);
      });
    });
  },
});
