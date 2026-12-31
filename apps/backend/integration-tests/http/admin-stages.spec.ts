import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import orderEdited from "../../src/subscribers/order-edited";
import { hire } from "../accounts";
import {
  addLine,
  addMade,
  addPriced,
  addStocked,
  askToCancel,
  cancelPaid,
  checkBag,
  defined,
  deliver,
  fillDetails,
  type HttpClient,
  moveOrder,
  openBag,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  payPath,
  placeBag,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  refusedWith,
  requestIn,
  requestPayment,
  sendWithMedusa,
  setFees,
  setLeadTime,
  setStock,
  type Shop,
  single,
  type StageName,
  statusOf,
  until,
  waitingRequest,
  whileRefused,
} from "../helpers";
import { usePaymob } from "../paymob";

// T031, US1, FR-001 to FR-004, FR-021, data-model.md D37 and D38, contracts/admin-api.md "Stages": an
// order goes through the workshop's stages, with who moved it and when, one move at a time.
jest.setTimeout(300_000);

const paymob = usePaymob();
/** The table that links an order to its row. */
const LINK = "order_order_order_progress_order_progress";

interface Row {
  id: string;
  stage: string;
  production_started: boolean;
  has_made_to_order: boolean;
  due_day: string | null;
  open: boolean;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let nile: { variantId: string } | undefined;

    const sql = async <T>(query: string) =>
      (await (dbConnection as { raw: (q: string) => Promise<{ rows: T[] }> }).raw(query)).rows;
    /** Its row, as the database has it. */
    const rowOf = async (orderId: string): Promise<Row | null> => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "order",
          fields: ["order_progress.*"],
          filters: { id: orderId },
        });
      return (data as unknown as { order_progress?: Row | null }[])[0]?.order_progress ?? null;
    };
    /** Mona's sofa, made to order in 6 weeks. */
    const sofa = async () => {
      nile ??= await addMade(api, shop, "Nile sofa", 68_000);
      return placeLines(api, shop, [nile]);
    };
    const move = (order: PlacedAnswer, from: StageName, to: StageName, body = {}) =>
      moveOrder(api, shop.admin, order.orderId, [from, to], body);
    const refusedMove = (order: PlacedAnswer, from: string, to: string, as = shop.admin) =>
      refusedWith(moveOrder(api, as, order.orderId, [from, to]));
    const panel = async (order: PlacedAnswer) =>
      (await orderPanel(api, shop, order.orderId)).progress;
    /** The panel's, once this many of its lines say that the customer was emailed: the worker's doing. */
    const toldTimes = async (order: PlacedAnswer, count: number) => {
      const progress = await until(
        () => panel(order),
        ({ timeline }) => timeline.filter(({ told }) => told).length >= count,
      );
      expect(progress.timeline.filter(({ told }) => told)).toHaveLength(count);
      return progress;
    };
    /** As an order placed before this feature: no row, and nothing kept on its lines. */
    const asBefore = async ({ orderId }: PlacedAnswer) => {
      await sql(`delete from order_progress where id in (
        select order_progress_id from order_order_order_progress_order_progress where order_id = '${orderId}')`);
      await sql(
        `delete from order_order_order_progress_order_progress where order_id = '${orderId}'`,
      );
      await sql(`update order_line_item set metadata = metadata - 'made_to_order' - 'lead_time_weeks'
        where id in (select item_id from order_item where order_id = '${orderId}')`);
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      nile = undefined;
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    describe("the stages of an order", () => {
      it("goes from placed to ready, each move with who made it and when", async () => {
        const sales = await hire(api, shop, "sales", { name: "Salma Adel" });
        const workshop = await hire(api, shop, "workshop", { name: "Hany Fawzy" });
        const order = await sofa();
        const today = egyptDay(new Date());
        const due = egyptDay(new Date(Date.parse(`${today}T12:00:00Z`) + 42 * 86_400_000));
        expect(await toldTimes(order, 1)).toEqual({
          stage: "placed",
          dueDay: due,
          late: false,
          next: "in_production",
          back: [],
          timeline: [{ from: null, to: "placed", at: expect.any(String), by: null, told: true }],
        });

        const started = await moveOrder(api, sales.as, order.orderId, ["placed", "in_production"]);
        expect(started.data.progress).toMatchObject({
          stage: "in_production",
          next: "quality_check",
          back: ["placed"],
        });
        await toldTimes(order, 2);
        await moveOrder(api, workshop.as, order.orderId, ["in_production", "quality_check"]);
        await move(order, "quality_check", "ready");
        const progress = await toldTimes(order, 3);
        expect(progress).toMatchObject({
          stage: "ready",
          next: null,
          back: ["placed", "in_production", "quality_check"],
          late: false,
        });
        expect(progress.timeline).toMatchObject([
          { from: null, to: "placed", by: null, told: true },
          { from: "placed", to: "in_production", by: "Salma Adel", told: true },
          // The customer sees it as in production, and gets no email about it.
          { from: "in_production", to: "quality_check", by: "Hany Fawzy", told: false },
          { from: "quality_check", to: "ready", by: OWNER_ENV.ADMIN_EMAIL, told: true },
        ]);
        const times = progress.timeline.map(({ at }) => Date.parse(at));
        expect(times).toEqual([...times].sort((a, b) => a - b));
        expect(await rowOf(order.orderId)).toMatchObject({
          stage: "ready",
          production_started: true,
          has_made_to_order: true,
          due_day: due,
          open: true,
        });
      });

      it("goes back to an earlier stage to correct a mistake, and tells the customer nothing new", async () => {
        const order = await sofa();
        await move(order, "placed", "in_production");
        await toldTimes(order, 2);
        await move(order, "in_production", "quality_check");
        const back = (await move(order, "quality_check", "placed")).data.progress;
        expect(back).toMatchObject({ stage: "placed", next: "in_production", back: [] });
        // It was in production once: what a cancelled order may keep follows that.
        expect(await rowOf(order.orderId)).toMatchObject({
          stage: "placed",
          production_started: true,
        });
        const again = (await move(order, "placed", "in_production")).data.progress;
        expect(again.timeline.map(({ to, told }) => [to, told])).toEqual([
          ["placed", true],
          ["in_production", true],
          ["quality_check", false],
          ["placed", false],
          ["in_production", false],
        ]);
      });

      it("with everything from stock goes from placed straight to ready, with no due day", async () => {
        const { variantId } = await addPriced(api, shop, "Aswan armchair", 12_000);
        const order = await placeLines(api, shop, [{ variantId }]);
        expect(await panel(order)).toMatchObject({
          stage: "placed",
          dueDay: null,
          late: false,
          next: "ready",
          back: [],
        });
        expect((await refusedMove(order, "placed", "in_production")).data.code).toBe("not_a_move");
        expect((await move(order, "placed", "ready")).data.progress).toMatchObject({
          stage: "ready",
          next: null,
          back: ["placed"],
        });
        expect(await rowOf(order.orderId)).toMatchObject({
          production_started: false,
          has_made_to_order: false,
          due_day: null,
        });
      });

      it("counts the longest lead time of its made to order pieces, and is late the day after", async () => {
        const armchair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const sofaPiece = await addMade(api, shop, "Nile sofa", 68_000, 8);
        const table = await addMade(api, shop, "Delta table", 20_000, 4);
        const order = await placeLines(api, shop, [armchair, table, sofaPiece]);
        const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));
        expect((await panel(order)).dueDay).toBe(day(56));
        const row = defined(await rowOf(order.orderId), "its row");
        const dueOn = (due: string) =>
          sql(`update order_progress set due_day = '${due}' where id = '${row.id}'`);
        await dueOn(day(0));
        expect(await panel(order)).toMatchObject({ late: false });
        await dueOn(day(-1));
        expect(await panel(order)).toMatchObject({ late: true });
        for (const [from, to, late] of [
          ["placed", "in_production", true],
          ["in_production", "quality_check", true],
          ["quality_check", "ready", false],
        ] as const) {
          expect((await move(order, from, to)).data.progress.late).toBe(late);
        }
      });
    });

    describe("what is refused", () => {
      it("a stage that is not next nor earlier, and one that is no stage", async () => {
        const order = await sofa();
        for (const [from, to] of [
          ["placed", "quality_check"],
          ["placed", "ready"],
          ["placed", "placed"],
        ] as const) {
          expect(await refusedMove(order, from, to)).toMatchObject({
            status: 409,
            data: { code: "not_a_move" },
          });
        }
        for (const body of [
          { from: "placed", to: "delivered" },
          { from: "placed", to: "cancelled" },
          { from: "delivered", to: "ready" },
          { from: "placed" },
          { to: "in_production" },
          { from: "placed", to: "in_production", confirmUnpaid: false },
          { from: "placed", to: "in_production", by: "user_other" },
        ]) {
          expect(
            await refusedWith(api.post(`/admin/orders/${order.orderId}/stage`, body, shop.admin)),
          ).toMatchObject({ status: 400, data: { code: "invalid" } });
        }
        expect(await rowOf(order.orderId)).toMatchObject({ stage: "placed" });
      });

      it("a move of two people at once: one is made, the other is told where it stands", async () => {
        const order = await sofa();
        const both = (
          await Promise.allSettled([0, 1].map(() => move(order, "placed", "in_production")))
        ).map((moved) =>
          moved.status === "fulfilled"
            ? moved.value
            : (moved.reason as { response: { status: number; data: unknown } }).response,
        );
        both.sort((a, b) => a.status - b.status);
        expect(both).toMatchObject([
          { status: 200, data: { progress: { stage: "in_production" } } },
          { status: 409, data: { code: "moved_meanwhile", stage: "in_production" } },
        ]);
        expect((await panel(order)).timeline).toHaveLength(2);
      });

      it("Workshop: back to placed, and an order with nothing to make", async () => {
        const { as } = await hire(api, shop, "workshop");
        const order = await sofa();
        await moveOrder(api, as, order.orderId, ["placed", "in_production"]);
        expect(await refusedMove(order, "in_production", "placed", as)).toMatchObject({
          status: 409,
          data: { code: "not_a_move" },
        });
        const { variantId } = await addPriced(api, shop, "Aswan armchair", 12_000);
        const stock = await placeLines(api, shop, [{ variantId }]);
        expect(await refusedMove(stock, "placed", "ready", as)).toMatchObject({
          status: 404,
          data: { code: "not_found" },
        });
        expect(await panel(stock)).toMatchObject({ stage: "placed" });
      });

      it("an order that isn't there, or without signing in", async () => {
        expect(
          await refusedWith(
            moveOrder(api, shop.admin, "order_unknown", ["placed", "in_production"]),
          ),
        ).toMatchObject({ status: 404, data: { code: "not_found" } });
        const order = await sofa();
        expect(await statusOf(moveOrder(api, {}, order.orderId, ["placed", "in_production"]))).toBe(
          401,
        );
      });
    });

    describe("starting production (FR-004)", () => {
      it("waits for the answer to a cancellation request", async () => {
        const order = await sofa();
        await askToCancel(api, shop, order);
        for (const as of [shop.admin, (await hire(api, shop, "workshop")).as]) {
          expect(await refusedMove(order, "placed", "in_production", as)).toMatchObject({
            status: 409,
            data: { code: "cancel_request_waiting" },
          });
        }
        const { id } = defined(await waitingRequest(api, shop, order.orderId), "the request");
        await api.post(`/admin/cancel-requests/${id}/decline`, {}, shop.admin);
        expect((await move(order, "placed", "in_production")).data.progress.stage).toBe(
          "in_production",
        );
        // Further on, a new request stops nothing: the workshop goes on until it is answered.
        await askToCancel(api, shop, order);
        expect(await statusOf(move(order, "in_production", "quality_check"))).toBe(200);
      });

      it("with a payment asked for and not paid: asks Sales, and leaves it to them from the Workshop", async () => {
        const { as } = await hire(api, shop, "workshop");
        const order = await sofa();
        await requestPayment(api, shop, order.orderId, 20_850);
        expect(await refusedMove(order, "placed", "in_production")).toMatchObject({
          status: 409,
          data: { code: "payment_waiting", amount: 20_850 },
        });
        for (const body of [{}, { confirmUnpaid: true }]) {
          const { status, data } = await refusedWith(
            moveOrder(api, as, order.orderId, ["placed", "in_production"], body),
          );
          expect(status).toBe(409);
          // No amount for the Workshop (FR-017).
          expect(data).toEqual({
            code: "payment_waiting",
            message: "Sales or the owner starts this one",
          });
        }
        expect(await panel(order)).toMatchObject({ stage: "placed" });
        expect(
          (await move(order, "placed", "in_production", { confirmUnpaid: true })).data.progress,
        ).toMatchObject({ stage: "in_production" });
        // Only starting asks: the workshop goes on by itself.
        expect(
          await statusOf(moveOrder(api, as, order.orderId, ["in_production", "quality_check"])),
        ).toBe(200);
      });

      it("asks again after the link ended unpaid, and not once some of it was paid", async () => {
        const order = await sofa();
        const { data } = await requestPayment(api, shop, order.orderId, 20_850);
        await sql(
          `update payment_request set expires_at = now() - interval '1 minute' where id = '${requestIn(data).id}'`,
        );
        expect(await refusedMove(order, "placed", "in_production")).toMatchObject({
          status: 409,
          data: { code: "payment_waiting", amount: 20_850 },
        });
        await recordPayment(api, shop, order.orderId, { amount: 5_000 });
        expect(await statusOf(move(order, "placed", "in_production"))).toBe(200);
      });

      it("goes on without a question once the payment is made", async () => {
        const order = await sofa();
        const { data } = await requestPayment(api, shop, order.orderId, 20_850);
        const path = payPath(requestIn(data).link);
        const { paymobUrl } = (
          await api.post<{ paymobUrl: string }>(`${path}/pay`, {}, shop.store())
        ).data;
        await paymob.pay(api, paymobUrl);
        expect(await statusOf(move(order, "placed", "in_production"))).toBe(200);
      });
    });

    describe("an order that ends", () => {
      it("delivered from any stage: the last line of its history, and no longer open", async () => {
        const sales = await hire(api, shop, "sales", { name: "Salma Adel" });
        const early = await sofa();
        await deliver(api, { ...shop, admin: sales.as }, early.orderId);
        const done = { progress: await toldTimes(early, 2) };
        expect(done.progress).toMatchObject({
          stage: "delivered",
          next: null,
          back: [],
          late: false,
        });
        expect(done.progress.timeline).toMatchObject([
          { from: null, to: "placed" },
          { from: "placed", to: "delivered", by: "Salma Adel", told: true },
        ]);
        const row = await until(
          () => rowOf(early.orderId),
          (now) => now?.open === false,
        );
        // The row keeps where it was: what is over is Medusa's to say.
        expect(row).toMatchObject({ stage: "placed", open: false });
        expect(await refusedMove(early, "placed", "in_production")).toMatchObject({
          status: 409,
          data: { code: "moved_meanwhile", stage: "delivered" },
        });
      });

      it("cancelled, by the panel with money paid or none, or by Medusa's own button", async () => {
        const unpaid = await sofa();
        await move(unpaid, "placed", "in_production");
        await toldTimes(unpaid, 2);
        await cancelPaid(api, shop, unpaid.orderId);
        const progress = await toldTimes(unpaid, 3);
        expect(progress).toMatchObject({ stage: "cancelled", next: null, back: [] });
        expect(progress.timeline.at(-1)).toMatchObject({
          from: "in_production",
          to: "cancelled",
          by: OWNER_ENV.ADMIN_EMAIL,
          told: true,
        });

        const paid = await sofa();
        await recordPayment(api, shop, paid.orderId, { amount: 10_000 });
        await cancelPaid(api, shop, paid.orderId, { kept: 0 });
        expect((await panel(paid)).timeline.at(-1)).toMatchObject({
          from: "placed",
          to: "cancelled",
          by: OWNER_ENV.ADMIN_EMAIL,
        });

        const byMedusa = await sofa();
        await api.post(`/admin/orders/${byMedusa.orderId}/cancel`, {}, shop.admin);
        const { stage, timeline } = await panel(byMedusa);
        expect(stage).toBe("cancelled");
        // Medusa's button keeps no name with it.
        expect(timeline.at(-1)).toMatchObject({ from: null, to: "cancelled", by: null });
        for (const { orderId } of [unpaid, paid, byMedusa]) {
          expect(
            await until(
              () => rowOf(orderId),
              (now) => now?.open === false,
            ),
          ).toMatchObject({ open: false });
        }
      });

      it("accepting a cancellation request says who did it", async () => {
        const order = await sofa();
        await askToCancel(api, shop, order);
        const { id } = defined(await waitingRequest(api, shop, order.orderId), "the request");
        await api.post(`/admin/cancel-requests/${id}/accept`, {}, shop.admin);
        expect((await panel(order)).timeline).toMatchObject([
          { to: "placed" },
          { from: "placed", to: "cancelled", by: OWNER_ENV.ADMIN_EMAIL },
        ]);
      });
    });

    describe("an order from before", () => {
      it("shows as placed with its due day, and gets its row with its first move", async () => {
        const order = await sofa();
        const { dueDay } = await panel(order);
        await asBefore(order);
        expect(await rowOf(order.orderId)).toBeNull();
        expect(await panel(order)).toMatchObject({
          stage: "placed",
          dueDay,
          next: "in_production",
          back: [],
        });
        const { progress } = (await move(order, "placed", "in_production")).data;
        expect(progress).toMatchObject({ stage: "in_production", dueDay, back: ["placed"] });
        expect(await rowOf(order.orderId)).toMatchObject({
          stage: "in_production",
          production_started: true,
          has_made_to_order: true,
          due_day: dueDay,
          open: true,
        });
      });

      it("everything from stock is read by today's stock with its own pieces added", async () => {
        const { productId, variantId } = await addPriced(api, shop, "Aswan armchair", 12_000);
        const order = await placeLines(api, shop, [{ variantId, quantity: 50 }]);
        await asBefore(order);
        expect(productId).toBeTruthy();
        expect((await move(order, "placed", "ready")).data.progress).toMatchObject({
          stage: "ready",
          dueDay: null,
        });
        expect(await rowOf(order.orderId)).toMatchObject({
          has_made_to_order: false,
          production_started: false,
        });
      });

      it("delivered with Medusa's own button, never moved: nothing to close", async () => {
        const order = await sofa();
        await asBefore(order);
        const fulfillment = await sendWithMedusa(getContainer(), api, shop, order.orderId);
        await api.post(
          `/admin/orders/${order.orderId}/fulfillments/${fulfillment}/mark-as-delivered`,
          {},
          shop.admin,
        );
        expect(await panel(order)).toMatchObject({ stage: "delivered", next: null });
        expect(await rowOf(order.orderId)).toBeNull();
      });
    });

    // An order from before: what its pieces are is read from today's stock, once.
    it("keeps what an order from before is made of from its first move, whatever the stock does", async () => {
      const { productId, variantId } = await addStocked(api, shop, "Siwa sofa", {
        stock: 0,
        backorder: true,
      });
      await setLeadTime(api, shop, productId, 4);
      const order = await placeLines(api, shop, [{ variantId }]);
      await asBefore(order);
      await move(order, "placed", "in_production");
      await setStock(api, shop, productId, variantId, 10);
      expect(await panel(order)).toMatchObject({ stage: "in_production", next: "quality_check" });
      const { steps, lines } = await orderPage(api, shop, order);
      expect(steps.map(({ key, state }) => [key, state])).toEqual([
        ["placed", "done"],
        ["in_production", "now"],
        ["ready", "next"],
        ["delivered", "next"],
      ]);
      expect(lines).toMatchObject([{ madeToOrder: true, leadTimeWeeks: 4 }]);
    });

    describe("an order whose pieces the Owner changed with Medusa's own button", () => {
      const edit = async (order: PlacedAnswer, change: (id: string) => Promise<unknown>) => {
        const { data } = await api.post<{ order_change: { order_id: string } }>(
          "/admin/order-edits",
          { order_id: order.orderId },
          shop.admin,
        );
        const id = data.order_change.order_id;
        await change(id);
        await api.post(`/admin/order-edits/${id}/request`, {}, shop.admin);
        await api.post(`/admin/order-edits/${id}/confirm`, {}, shop.admin);
      };
      const add = (order: PlacedAnswer, variant_id: string) =>
        edit(order, (id) =>
          api.post(
            `/admin/order-edits/${id}/items`,
            { items: [{ variant_id, quantity: 1 }] },
            shop.admin,
          ),
        );
      const dueIn = (weeks: number) =>
        egyptDay(
          new Date(Date.parse(`${egyptDay(new Date())}T12:00:00Z`) + weeks * 7 * 86_400_000),
        );

      it("goes to the workshop once a piece to make is added, with its due day", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [chair]);
        expect(await panel(order)).toMatchObject({ next: "ready", dueDay: null });
        await add(order, sofa.variantId);
        const row = await until(
          () => rowOf(order.orderId),
          (now) => now?.has_made_to_order === true,
        );
        expect(row).toMatchObject({ has_made_to_order: true, due_day: dueIn(6) });
        expect((await move(order, "placed", "in_production")).data.progress).toMatchObject({
          stage: "in_production",
          dueDay: dueIn(6),
        });
        // What was there keeps what the customer was told of it.
        const { lines } = await orderPage(api, shop, order);
        expect(lines.map(({ title, madeToOrder }) => [title, madeToOrder])).toEqual([
          ["Aswan armchair", false],
          ["Nile sofa", true],
        ]);
      });

      it("is due later when a piece that takes longer is added, and never sooner", async () => {
        const [sofa, bed, bench] = [
          await addMade(api, shop, "Nile sofa", 68_000, 6),
          await addMade(api, shop, "Dahab bed", 52_000, 8),
          await addMade(api, shop, "Siwa bench", 21_000, 2),
        ] as const;
        const order = await placeLines(api, shop, [sofa]);
        await add(order, bench.variantId);
        await add(order, bed.variantId);
        const row = await until(
          () => rowOf(order.orderId),
          (now) => now?.due_day === dueIn(8),
        );
        expect(row?.due_day).toBe(dueIn(8));
      });

      it("has nothing to make any more once that piece is taken off, and still goes on", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [chair, sofa]);
        await move(order, "placed", "in_production");
        const { data } = await api.get<{
          order: { items: { id: string; variant_id: string }[] };
        }>(`/admin/orders/${order.orderId}?fields=items.id,items.variant_id`, shop.admin);
        const line = single(data.order.items.filter((item) => item.variant_id === sofa.variantId));
        await edit(order, (id) =>
          api.post(`/admin/order-edits/${id}/items/item/${line.id}`, { quantity: 0 }, shop.admin),
        );
        const row = await until(
          () => rowOf(order.orderId),
          (now) => now?.has_made_to_order === false,
        );
        expect(row).toMatchObject({ has_made_to_order: false, due_day: null });
        expect(await panel(order)).toMatchObject({ next: "quality_check", dueDay: null });
      });

      it("is due on the right day when it could not be kept the first time", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [chair]);
        const container = getContainer();
        const event = { name: "order-edit.confirmed", data: { order_id: order.orderId } };
        const come = () => orderEdited({ event, container, pluginOptions: {} });
        await whileRefused(container, { table: "order_progress", on: "UPDATE" }, async () => {
          await add(order, sofa.variantId);
          await expect(come()).rejects.toThrow("The database refused it");
        });
        await come();
        expect(await rowOf(order.orderId)).toMatchObject({
          has_made_to_order: true,
          due_day: dueIn(6),
        });
      });

      it("of an order from before the stages, waits for its first move", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const sofa = await addMade(api, shop, "Nile sofa", 68_000);
        const order = await placeLines(api, shop, [chair]);
        await asBefore(order);
        await add(order, sofa.variantId);
        await move(order, "placed", "in_production");
        expect(await rowOf(order.orderId)).toMatchObject({ has_made_to_order: true });
      });
    });

    describe("a step that fails", () => {
      it.each([
        ["the row", { table: "order_progress", on: "UPDATE" }],
        ["the history", { table: "team_change", on: "INSERT" }],
      ] as const)(
        "%s: the order stays where it was, and moves once all is well",
        async (_, refused) => {
          const order = await sofa();
          await toldTimes(order, 1);
          const before = await orderPanel(api, shop, order.orderId);
          await whileRefused(getContainer(), refused, async () => {
            expect(await statusOf(move(order, "placed", "in_production"))).toBe(500);
          });
          expect(await orderPanel(api, shop, order.orderId)).toEqual(before);
          expect(await rowOf(order.orderId)).toMatchObject({
            stage: "placed",
            production_started: false,
          });
          expect(await statusOf(move(order, "placed", "in_production"))).toBe(200);
        },
      );

      it.each([
        ["the row", { table: "order_progress", on: "INSERT" }],
        ["the row's link", { table: LINK, on: "INSERT" }],
        ["the history", { table: "team_change", on: "INSERT" }],
      ] as const)("%s of an order from before: no row is left", async (_, refused) => {
        const order = await sofa();
        await asBefore(order);
        await whileRefused(getContainer(), refused, async () => {
          expect(await statusOf(move(order, "placed", "in_production"))).toBe(500);
        });
        expect(await rowOf(order.orderId)).toBeNull();
        expect(await sql("select id from order_progress where deleted_at is null")).toEqual([]);
      });
    });

    it("is one row for each order, made with it", async () => {
      const { variantId } = await addMade(api, shop, "Nile sofa", 68_000);
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, variantId);
      await fillDetails(api, shop, cartId);
      const { total } = await checkBag(api, shop, cartId);
      // Pressed twice: one order.
      const both = await Promise.all(
        [0, 1].map(() => statusOf(placeBag(api, shop, cartId, total))),
      );
      expect(both.filter((status) => status === 200).length).toBeGreaterThan(0);
      const rows = await sql<{ order_id: string }>(
        "select order_id from order_order_order_progress_order_progress where deleted_at is null",
      );
      expect(single(rows).order_id).toMatch(/^order_/);
      expect(await sql("select id from order_progress where deleted_at is null")).toHaveLength(1);
    });
  },
});
