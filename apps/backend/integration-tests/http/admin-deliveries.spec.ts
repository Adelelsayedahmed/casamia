import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import type { Stop } from "../../src/lib/deliveries";
import { egyptDay } from "../../src/lib/egypt-days";
import { hire } from "../accounts";
import {
  addMade,
  addStocked,
  askToCancel,
  cancelPaid,
  deliver,
  type HttpClient,
  moveOrder,
  openShop,
  type PlacedAnswer,
  placeLines,
  planDelivery,
  recordPayment,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";

// T054, US2, FR-009 and FR-010, contracts/admin-api.md "Deliveries": the orders ready with no day, those
// whose day has passed, and the coming days in order, with all that the driver needs.
jest.setTimeout(300_000);

const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));

interface Answer {
  noDay: Stop[];
  overdue: Stop[];
  days: { day: string; stops: Stop[] }[];
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sofa: { variantId: string };
    let cushion: { variantId: string };

    const list = async (as = shop.admin) => (await api.get<Answer>("/admin/deliveries", as)).data;
    const numbers = async () => {
      const { noDay, overdue, days } = await list();
      const of = (stops: Stop[]) => stops.map(({ number }) => number);
      return {
        noDay: of(noDay),
        overdue: of(overdue),
        days: days.map(({ day, stops }) => [day, of(stops)]),
      };
    };
    const plan = ({ orderId }: PlacedAnswer, body: object) =>
      planDelivery(api, shop.admin, orderId, body);
    const ready = ({ orderId }: PlacedAnswer) =>
      moveOrder(api, shop.admin, orderId, ["placed", "ready"]);
    /** Puts an order's day in the past, as when nobody was home. */
    const wasOn = ({ orderId }: PlacedAnswer, passed: string) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(
        `update order_progress set delivery_day = '${passed}' where id = (
          select order_progress_id from order_order_order_progress_order_progress
          where order_id = '${orderId}')`,
      );
    const place = (...pieces: { variantId: string; quantity?: number }[]) =>
      placeLines(api, shop, pieces);

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      sofa = await addMade(api, shop, "Nile sofa", 68_000);
      cushion = await addStocked(api, shop, "Siwa cushion", { stock: 50, backorder: false });
    });

    it("is empty with nothing ready and no day set", async () => {
      await place(sofa);
      expect(await list()).toEqual({ noDay: [], overdue: [], days: [] });
    });

    it("lists what is ready with no day, what was not delivered, and the days in order", async () => {
      const [placed, readyFirst, readyNext, missed, later, morning, noHours, afternoon] = [
        await place(sofa),
        await place(cushion),
        await place(cushion),
        await place(cushion),
        await place(sofa),
        await place(cushion),
        await place(cushion),
        await place(cushion),
      ] as const;
      await ready(readyNext);
      await ready(readyFirst);
      await plan(missed, { day: day(1) });
      await wasOn(missed, day(-2));
      // A day can be agreed before the order is ready.
      await plan(later, { day: day(9) });
      await plan(afternoon, { day: day(2), from: "15:00", to: "18:00" });
      await plan(noHours, { day: day(2) });
      await plan(morning, { day: day(2), from: "09:00", to: "12:00" });
      expect(await numbers()).toEqual({
        noDay: [readyFirst.number, readyNext.number],
        overdue: [missed.number],
        days: [
          [day(2), [morning.number, afternoon.number, noHours.number]],
          [day(9), [later.number]],
        ],
      });
      const all = JSON.stringify(await list());
      expect(all).not.toContain(`"number":${String(placed.number)}`);
    });

    it("shows today as a coming day", async () => {
      const order = await place(cushion);
      await plan(order, { day: day(0) });
      expect(await numbers()).toMatchObject({ overdue: [], days: [[day(0), [order.number]]] });
    });

    it("has all the driver needs of an order: who, where, what, and the cash to collect", async () => {
      const order = await place(sofa, { ...cushion, quantity: 2 });
      await recordPayment(api, shop, order.orderId, { amount: 20_000 });
      const how = { from: "10:00", to: "14:00", carrier: "casamia", note: "Third floor, no lift" };
      await plan(order, { day: day(1), ...how });
      const total = (
        await api.get<{ total: number }>(`/admin/orders/${order.orderId}/casamia`, shop.admin)
      ).data.total;
      const [only] = (await list()).days;
      expect(only).toEqual({
        day: day(1),
        stops: [
          {
            id: order.orderId,
            number: order.number,
            stage: "placed",
            name: "Mona Hassan",
            mobile: "+20 10 1234 5678",
            governorate: "Alexandria",
            address: {
              governorate: "eg-alx",
              city: "Smouha",
              street: "Fawzy Moaz Street",
              building: "12",
              floor: "4",
              apartment: "8",
              landmark: "Opposite Smouha Club",
            },
            pieces: [
              expect.objectContaining({ name: "Nile sofa", quantity: 1, customSize: null }),
              expect.objectContaining({ name: "Siwa cushion", quantity: 2 }),
            ],
            plan: { day: day(1), ...how, courierName: null, courierLink: null },
            ...{ toCollect: total - 20_000, cancelAsked: false },
          },
        ],
      });
    });

    it("marks an order whose customer asked to cancel", async () => {
      const order = await place(cushion);
      await plan(order, { day: day(1) });
      await askToCancel(api, shop, order);
      expect((await list()).days).toMatchObject([{ stops: [{ cancelAsked: true }] }]);
    });

    it("lets go of an order at once when it is delivered or cancelled", async () => {
      const [delivered, cancelled] = [await place(cushion), await place(cushion)] as const;
      for (const order of [delivered, cancelled]) await plan(order, { day: day(1) });
      expect((await numbers()).days).toEqual([[day(1), [delivered.number, cancelled.number]]]);
      await deliver(api, shop, delivered.orderId);
      expect((await numbers()).days).toEqual([[day(1), [cancelled.number]]]);
      await cancelPaid(api, shop, cancelled.orderId);
      expect(await list()).toEqual({ noDay: [], overdue: [], days: [] });
    });

    describe("who may see it", () => {
      it("is Sales' and the Owner's, not the Workshop's", async () => {
        const sales = await hire(api, shop, "sales");
        const workshop = await hire(api, shop, "workshop");
        expect(await list(sales.as)).toEqual({ noDay: [], overdue: [], days: [] });
        expect(await statusOf(api.get("/admin/deliveries", workshop.as))).toBe(403);
      });
    });
  },
});
