import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import {
  addPriced,
  type HttpClient,
  openShop,
  orderPanel,
  OWNER_ENV,
  type PanelAnswer,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  recordPayment,
  refusedWith,
  setFees,
  type Shop,
  single,
  statusOf,
  toldPanel,
} from "../helpers";
import { usePaymob } from "../paymob";

// T042 (feature 004), US3, FR-013, FR-015, SC-003, contracts/admin-api.md, data-model.md D30, D35,
// research R8: the payments the team records by hand on the "Casamia order" panel, and removing one
// recorded by mistake; the money as in contracts/money.md examples 6 and 7.
jest.setTimeout(300_000);

const paymob = usePaymob();

/** The order's payment collections as Medusa keeps them. */
interface Kept {
  total: number;
  summary: { current_order_total: number; paid_total: number };
  payment_collections: {
    id: string;
    amount: number;
    status: string;
    metadata: Record<string, unknown> | null;
    payments: {
      amount: number;
      provider_id: string;
      captured_at: string | null;
      canceled_at: string | null;
      captures: { amount: number; created_by: string | null }[];
      refunds: {
        amount: number;
        created_by: string | null;
        metadata: Record<string, unknown> | null;
      }[];
    }[];
  }[];
}

async function keptOf(container: MedusaContainer, orderId: string): Promise<Kept> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order",
    fields: [
      "total",
      "summary.*",
      "payment_collections.id",
      "payment_collections.amount",
      "payment_collections.status",
      "payment_collections.metadata",
      "payment_collections.payments.*",
      "payment_collections.payments.captures.*",
      "payment_collections.payments.refunds.*",
    ],
    filters: { id: orderId },
  });
  return single(JSON.parse(JSON.stringify(data)) as Kept[]);
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let placed: PlacedAnswer;
    const today = () => egyptDay(new Date());
    /** The day `days` after today, in Egypt; before it when negative. */
    const dayFromToday = (days: number) =>
      new Date(Date.parse(today()) + days * 86_400_000).toISOString().slice(0, 10);

    const remove = (collectionId: string, orderId = placed.orderId) =>
      api.delete<PanelAnswer>(`/admin/orders/${orderId}/payments/${collectionId}`, shop.admin);
    const firstPayment = (panel: PanelAnswer) =>
      panel.money.payments[0] as PanelAnswer["money"]["payments"][number];

    // Example 6's order: 40,000, cash on delivery.
    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      variantId = (await addPriced(api, shop, "Siwa sofa", 38_500)).variantId;
      placed = await placeLines(api, shop, [{ variantId }]);
      await toldPanel(api, shop, placed.orderId);
    });

    describe("recording a payment", () => {
      it("keeps it as a payment of its own with its way, day, note and who recorded it (example 6)", async () => {
        const yesterday = dayFromToday(-1);
        const { status, data } = await recordPayment(api, shop, placed.orderId, {
          amount: 10_000,
          paidOn: yesterday,
          note: "  Receipt 12  ",
        });
        expect(status).toBe(201);
        expect(data).toMatchObject({
          status: "placed",
          total: 40_000,
          money: {
            method: "cash_on_delivery",
            payments: [
              {
                way: "cash_showroom",
                online: null,
                amount: 10_000,
                paidOn: yesterday,
                note: "Receipt 12",
                recordedBy: OWNER_ENV.ADMIN_EMAIL,
                removed: null,
              },
            ],
            paid: 10_000,
            refunded: 0,
            costs: 40_000,
            stillToPay: 30_000,
            owedBack: 0,
            can: { record: true },
          },
        });
        expect(await orderPanel(api, shop, placed.orderId)).toEqual(data);

        const kept = await keptOf(getContainer(), placed.orderId);
        const collection = kept.payment_collections.find((c) => c.id === firstPayment(data).id);
        expect(collection).toMatchObject({
          amount: 10_000,
          status: "completed",
          metadata: {
            recorded: { way: "cash_showroom", paid_on: yesterday, note: "Receipt 12" },
          },
        });
        const payment = single(collection?.payments ?? []);
        expect(payment).toMatchObject({
          amount: 10_000,
          provider_id: "pp_system_default",
          captured_at: expect.any(String),
          refunds: [],
        });
        expect(single(payment.captures)).toMatchObject({
          amount: 10_000,
          created_by: expect.stringMatching(/^user_/),
        });
        // Medusa's own order page counts it too.
        expect(kept.summary).toMatchObject({ current_order_total: 40_000, paid_total: 10_000 });
      });

      it("cancels 003's cash to collect once the order is paid in full, and not before", async () => {
        const authorization = async () => {
          const { payment_collections } = await keptOf(getContainer(), placed.orderId);
          return single(
            payment_collections.filter((c) => c.metadata?.recorded === undefined),
          ).payments.map(({ captured_at, canceled_at }) => [captured_at, canceled_at !== null]);
        };
        await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        expect(await authorization()).toEqual([[null, false]]);
        const { data } = await recordPayment(api, shop, placed.orderId, {
          amount: 30_000,
          way: "card_machine",
        });
        expect(data.money).toMatchObject({ paid: 40_000, stillToPay: 0, can: { record: false } });
        expect(data.money.payments.map((p) => [p.way, p.amount])).toEqual([
          ["cash_showroom", 10_000],
          ["card_machine", 30_000],
        ]);
        expect(await authorization()).toEqual([[null, true]]);
      });

      it.each(["cash_showroom", "card_machine", "cash_on_delivery", "bank_transfer"])(
        "takes each way: %s",
        async (way) => {
          const { data } = await recordPayment(api, shop, placed.orderId, { amount: 1, way });
          expect(firstPayment(data)).toMatchObject({ way, amount: 1, note: null });
        },
      );

      it("refuses more than is still to pay, and once nothing is", async () => {
        expect(
          await refusedWith(recordPayment(api, shop, placed.orderId, { amount: 40_001 })),
        ).toMatchObject({ status: 409, data: { code: "too_much" } });
        await recordPayment(api, shop, placed.orderId, { amount: 40_000 });
        expect(
          await refusedWith(recordPayment(api, shop, placed.orderId, { amount: 1 })),
        ).toMatchObject({ status: 409, data: { code: "nothing_to_pay" } });
        expect((await orderPanel(api, shop, placed.orderId)).money.payments).toHaveLength(1);
      });

      it("refuses an order paid online and a cancelled one", async () => {
        const online = await placePaidOnline(api, shop, paymob, [{ variantId }]);
        expect(
          await refusedWith(recordPayment(api, shop, online.orderId, { amount: 1 })),
        ).toMatchObject({ status: 409, data: { code: "nothing_to_pay" } });
        await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
        expect(
          await refusedWith(recordPayment(api, shop, placed.orderId, { amount: 1 })),
        ).toMatchObject({ status: 409, data: { code: "cancelled" } });
        expect((await orderPanel(api, shop, placed.orderId)).money).toMatchObject({
          payments: [],
          can: { record: false },
        });
      });

      it("refuses what is not a payment: invalid, nothing recorded", async () => {
        const bodies: [string, Record<string, unknown>][] = [
          ["nothing", { amount: 0 }],
          ["less than nothing", { amount: -1 }],
          ["piastres", { amount: 10.5 }],
          ["words", { amount: "10000" }],
          ["a way we don't have", { amount: 1, way: "cheque" }],
          ["online: only Paymob marks online money paid", { amount: 1, way: "online" }],
          ["a day to come", { amount: 1, paidOn: dayFromToday(1) }],
          ["a day that isn't one", { amount: 1, paidOn: "2026-02-30" }],
          ["a note over 500 characters", { amount: 1, note: "x".repeat(501) }],
          ["something else", { amount: 1, recorded_by: "user_other" }],
        ];
        for (const [what, body] of bodies) {
          const { status, data } = await refusedWith(
            recordPayment(api, shop, placed.orderId, body as { amount: number }),
          );
          expect([what, status, data.code]).toEqual([what, 400, "invalid"]);
        }
        const kept = await recordPayment(api, shop, placed.orderId, {
          amount: 1,
          note: "x".repeat(500),
        });
        expect(kept.data.money.payments).toHaveLength(1);
        expect(firstPayment(kept.data).note).toHaveLength(500);
      });

      it("records one of two pressed at once when only one is left to pay (SC-003)", async () => {
        const answers = await Promise.allSettled([
          recordPayment(api, shop, placed.orderId, { amount: 40_000 }),
          recordPayment(api, shop, placed.orderId, { amount: 40_000, way: "card_machine" }),
        ]);
        expect(answers.map((a) => a.status).sort()).toEqual(["fulfilled", "rejected"]);
        const refused = answers.find((a) => a.status === "rejected") as PromiseRejectedResult;
        expect((refused.reason as { response: unknown }).response).toMatchObject({
          status: 409,
          data: { code: "nothing_to_pay" },
        });
        const { money } = await orderPanel(api, shop, placed.orderId);
        expect(money).toMatchObject({ paid: 40_000, stillToPay: 0, owedBack: 0 });
        expect(money.payments).toHaveLength(1);
      });

      it("answers 404 for an order that does not exist", async () => {
        expect(
          await refusedWith(recordPayment(api, shop, "order_unknown", { amount: 1 })),
        ).toMatchObject({ status: 404, data: { code: "not_found" } });
      });
    });

    describe("removing a payment recorded by mistake", () => {
      it("stops counting it and keeps it with who and when (example 7)", async () => {
        const first = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        const second = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        expect(second.data.money).toMatchObject({ paid: 20_000, stillToPay: 20_000 });
        const mistake = second.data.money.payments[1] as { id: string };

        const before = Date.now();
        const { status, data } = await remove(mistake.id);
        expect(status).toBe(200);
        expect(data.money).toMatchObject({
          paid: 10_000,
          refunded: 0,
          costs: 40_000,
          stillToPay: 30_000,
          owedBack: 0,
          can: { record: true },
        });
        expect(data.money.payments.map((p) => [p.id, p.removed === null])).toEqual([
          [firstPayment(first.data).id, true],
          [mistake.id, false],
        ]);
        const removed = data.money.payments[1]?.removed as { by: string; at: string };
        expect(removed.by).toBe(OWNER_ENV.ADMIN_EMAIL);
        expect(new Date(removed.at).getTime()).toBeGreaterThanOrEqual(before - 1_000);
        expect(await orderPanel(api, shop, placed.orderId)).toEqual(data);

        // One Medusa refund of the whole payment, marked; the order costs what it did.
        const kept = await keptOf(getContainer(), placed.orderId);
        const collection = kept.payment_collections.find((c) => c.id === mistake.id);
        expect(single(single(collection?.payments ?? []).refunds)).toMatchObject({
          amount: 10_000,
          created_by: expect.stringMatching(/^user_/),
          metadata: { removed: true },
        });
        expect(kept.total).toBe(40_000);
        expect(kept.summary.current_order_total).toBe(40_000);
      });

      it("refuses it a second time, and removes it once when pressed twice at once", async () => {
        const { data } = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        const { id } = firstPayment(data);
        const answers = await Promise.allSettled([remove(id), remove(id)]);
        expect(answers.map((a) => a.status).sort()).toEqual(["fulfilled", "rejected"]);
        expect(await refusedWith(remove(id))).toMatchObject({
          status: 409,
          data: { code: "already_removed" },
        });
        const kept = await keptOf(getContainer(), placed.orderId);
        const collection = kept.payment_collections.find((c) => c.id === id);
        expect(single(collection?.payments ?? []).refunds).toHaveLength(1);
      });

      it("leaves the rest to be recorded again, also after the order was paid in full", async () => {
        const { data } = await recordPayment(api, shop, placed.orderId, { amount: 40_000 });
        expect((await remove(firstPayment(data).id)).data.money).toMatchObject({
          paid: 0,
          stillToPay: 40_000,
        });
        const again = await recordPayment(api, shop, placed.orderId, {
          amount: 40_000,
          way: "bank_transfer",
        });
        expect(again.data.money).toMatchObject({ paid: 40_000, stillToPay: 0, owedBack: 0 });
      });

      it("refuses a payment made online", async () => {
        const online = await placePaidOnline(api, shop, paymob, [{ variantId }]);
        const { id } = firstPayment(await orderPanel(api, shop, online.orderId));
        expect(await refusedWith(remove(id, online.orderId))).toMatchObject({
          status: 409,
          data: { code: "online_payment" },
        });
        expect((await orderPanel(api, shop, online.orderId)).money.paid).toBe(40_000);
      });

      it("answers 404 for an order or a payment that does not exist, and for another order's", async () => {
        const { data } = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        const { id } = firstPayment(data);
        const other = await placeLines(api, shop, [{ variantId }]);
        for (const request of [
          remove(id, "order_unknown"),
          remove("pay_col_unknown"),
          remove(id, other.orderId),
        ]) {
          expect(await refusedWith(request)).toMatchObject({
            status: 404,
            data: { code: "not_found" },
          });
        }
        expect((await orderPanel(api, shop, placed.orderId)).money.paid).toBe(10_000);
      });
    });

    describe("without an admin session", () => {
      it("is refused, and nothing changes", async () => {
        const { data } = await recordPayment(api, shop, placed.orderId, { amount: 10_000 });
        const path = `/admin/orders/${placed.orderId}/payments`;
        const body = { way: "cash_showroom", amount: 1, paidOn: today() };
        expect(await statusOf(api.post(path, body))).toBe(401);
        expect(await statusOf(api.delete(`${path}/${firstPayment(data).id}`))).toBe(401);
        expect(await orderPanel(api, shop, placed.orderId)).toEqual(data);
      });
    });
  },
});
