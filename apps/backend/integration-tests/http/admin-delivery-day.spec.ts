import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { hire } from "../accounts";
import {
  addMade,
  askToCancel,
  cancelPaid,
  deliver,
  type HttpClient,
  openShop,
  orderPanel,
  type PanelAnswer,
  type PlacedAnswer,
  placeLines,
  planDelivery,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  toldPanel,
  whileRefused,
} from "../helpers";

// T053, US2, FR-008 and FR-021, data-model.md D37 and D38, contracts/admin-api.md "Deliveries": the team
// sets, changes and removes the day an order is delivered, each with who did it.
jest.setTimeout(300_000);

const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let order: PlacedAnswer;

    const plan = (body: object, as = shop.admin) => planDelivery(api, as, order.orderId, body);
    const panel = () => orderPanel(api, shop, order.orderId);
    const empty = {
      ...{ from: null, to: null, carrier: null, note: null },
      ...{ courierName: null, courierLink: null },
    };
    const lines = ({ progress }: PanelAnswer) =>
      progress.timeline.map(({ to, by, told, slot }) => [to, by, told, slot]);
    const sql = async (query: string) =>
      (await (dbConnection as { raw: (q: string) => Promise<{ rows: unknown[] }> }).raw(query))
        .rows;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      order = await placeLines(api, shop, [await addMade(api, shop, "Nile sofa", 68_000)]);
    });

    it("sets a day with hours, who brings it and a note, then changes and removes it", async () => {
      const sales = await hire(api, shop, "sales", { name: "Salma Adel" });
      expect((await panel()).delivery).toBeNull();
      const first = { day: day(3), from: "10:00", to: "14:00", carrier: "casamia" };
      const set = await plan({ ...first, note: "Third floor, no lift" }, sales.as);
      const slot = { day: day(3), from: "10:00", to: "14:00" };
      expect(set.data.delivery).toEqual({ ...empty, ...first, note: "Third floor, no lift" });
      expect(lines(await toldPanel(api, shop, order.orderId))).toEqual([
        ["placed", null, true, undefined],
        ["delivery_day", "Salma Adel", true, slot],
      ]);

      // Another note and someone else bringing it: kept, and not a new day.
      const courier = {
        ...{ ...first, carrier: "courier", courierName: "Bosta" },
        courierLink: "https://bosta.example/track/7",
      };
      expect((await plan(courier)).data.delivery).toEqual({ ...empty, ...courier });
      expect(lines(await panel())).toHaveLength(2);

      const moved = (await plan({ day: day(4) })).data;
      expect(moved.delivery).toEqual({ ...empty, day: day(4) });
      await toldPanel(api, shop, order.orderId);
      const removed = (await plan({ day: null })).data;
      expect(removed.delivery).toBeNull();
      expect(lines(removed).slice(2)).toEqual([
        ["delivery_day", "owner@casamia.test", true, { day: day(4), from: null, to: null }],
        ["delivery_day", "owner@casamia.test", false, null],
      ]);
      // Who changed what is kept, the note and the customer left out of it.
      expect(
        await sql(`select action, "from", "to" from team_change where about = '${order.orderId}'
          order by created_at, id`),
      ).toEqual([
        { action: "delivery_day", from: null, to: `${day(3)} 10:00-14:00` },
        { action: "delivery_details", from: null, to: null },
        { action: "delivery_day", from: `${day(3)} 10:00-14:00`, to: day(4) },
        { action: "delivery_day", from: day(4), to: null },
      ]);
    });

    it("keeps nothing of a save that changes nothing", async () => {
      await plan({ day: day(3), note: "Ring twice" });
      await plan({ day: day(3), note: " Ring twice " });
      await plan({ day: day(3), note: "Ring twice", carrier: "" });
      expect(await sql(`select id from team_change where about = '${order.orderId}'`)).toHaveLength(
        1,
      );
    });

    it("never replaces what someone else saved since the panel was opened", async () => {
      await plan({ day: day(3), note: "Ring twice" });
      const seen = (await panel()).delivery;
      const theirs = { ...empty, day: day(6), note: "Gate code 4411" };
      await plan(theirs);
      // An old form, "Remove the day" on an old panel, and one opened before there was any day.
      for (const old of [
        { ...seen, note: "Ring twice, then call", seen },
        { day: null, seen },
        { day: day(9), seen: null },
      ]) {
        expect(await refusedWith(plan(old))).toMatchObject({
          status: 409,
          data: { code: "changed_meanwhile" },
        });
      }
      expect((await panel()).delivery).toEqual(theirs);
      // The same as theirs is no change.
      expect((await plan({ ...theirs, seen })).data.delivery).toEqual(theirs);
      await plan({ day: null });
      expect(await refusedWith(plan({ ...theirs, day: day(7), seen: theirs }))).toMatchObject({
        data: { code: "changed_meanwhile" },
      });
      expect((await panel()).delivery).toBeNull();
    });

    it("waits for the answer to a request to cancel; the note does not", async () => {
      await plan({ day: day(3) });
      await askToCancel(api, shop, order);
      expect(await refusedWith(plan({ day: day(4) }))).toMatchObject({
        status: 409,
        data: { code: "cancel_request_waiting" },
      });
      expect((await plan({ day: day(3), note: "Ring twice" })).data.delivery).toMatchObject({
        note: "Ring twice",
      });
      expect((await plan({ day: null })).data.delivery).toBeNull();
    });

    it("is for today or later; what is left can change once the day has passed", async () => {
      expect(await refusedWith(plan({ day: day(-1) }))).toMatchObject({
        status: 400,
        data: { code: "past_day" },
      });
      await plan({ day: day(0), from: "10:00", to: "14:00" });
      await sql(`update order_progress set delivery_day = '${day(-1)}'`);
      const passed = { day: day(-1), from: "10:00", to: "14:00" };
      const noted = await plan({ ...passed, note: "Nobody was home" });
      expect(noted.data.delivery).toMatchObject({ ...passed, note: "Nobody was home" });
      expect(await refusedWith(plan({ ...passed, to: "15:00" }))).toMatchObject({
        status: 400,
        data: { code: "past_day" },
      });
      expect((await plan({ day: null })).data.delivery).toBeNull();
    });

    it("refuses what is not a plan, and an order that isn't there", async () => {
      expect(await refusedWith(plan({ day: day(3), from: "10:00" }))).toMatchObject({
        status: 400,
        data: { code: "invalid" },
      });
      expect(await refusedWith(plan({}))).toMatchObject({ status: 400, data: { code: "invalid" } });
      expect(
        await statusOf(planDelivery(api, shop.admin, "order_01NOTTHERE", { day: day(3) })),
      ).toBe(404);
    });

    it("refuses an order delivered or cancelled", async () => {
      await plan({ day: day(3) });
      await deliver(api, shop, order.orderId);
      expect(await refusedWith(plan({ day: day(4) }))).toMatchObject({
        status: 409,
        data: { code: "closed_order" },
      });
      const other = await placeLines(api, shop, [await addMade(api, shop, "Siwa sofa", 40_000)]);
      await cancelPaid(api, shop, other.orderId);
      expect(
        await refusedWith(planDelivery(api, shop.admin, other.orderId, { day: day(3) })),
      ).toMatchObject({ status: 409, data: { code: "closed_order" } });
    });

    it("is not the Workshop's to do", async () => {
      const workshop = await hire(api, shop, "workshop");
      expect(await statusOf(plan({ day: day(3) }, workshop.as))).toBe(403);
    });

    describe("an order placed before the stages", () => {
      beforeEach(async () => {
        await sql("delete from order_progress");
        await sql("delete from order_order_order_progress_order_progress");
      });

      it("gets its row with its first day, still at Placed", async () => {
        await plan({ day: day(3) });
        const { delivery, progress } = await panel();
        expect(delivery).toMatchObject({ day: day(3) });
        expect(progress).toMatchObject({ stage: "placed", next: "in_production" });
      });

      it("keeps none when the day could not be written down", async () => {
        await whileRefused(getContainer(), { table: "team_change", on: "INSERT" }, async () => {
          expect(await statusOf(plan({ day: day(3) }))).toBe(500);
        });
        expect(await sql("select id from order_progress")).toEqual([]);
        expect((await panel()).delivery).toBeNull();
      });
    });

    it("keeps the day it had when a change could not be written down", async () => {
      await plan({ day: day(3), note: "Ring twice" });
      await whileRefused(getContainer(), { table: "team_change", on: "INSERT" }, async () => {
        expect(await statusOf(plan({ day: day(4) }))).toBe(500);
      });
      expect((await panel()).delivery).toMatchObject({ day: day(3), note: "Ring twice" });
    });
  },
});
