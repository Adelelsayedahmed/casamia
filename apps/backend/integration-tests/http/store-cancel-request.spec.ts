import { beforeEach, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { createStep, createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk";
import { underOrderLock } from "../../src/lib/order-lock";
import { CANCEL_REQUEST_MODULE } from "../../src/modules/cancel-request";
import type CancelRequestModuleService from "../../src/modules/cancel-request/service";
import { askToCancelWorkflow } from "../../src/workflows/cancel-request";
import {
  addStocked,
  askToCancel,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  refusedWith,
  setFees,
  type Shop,
  stockOf,
  type StockedProductAnswer,
  statusOf,
  whileRefused,
} from "../helpers";

// T073, US4, FR-022, FR-024, contracts/store-api.md, research R15: "Ask to cancel" on the order's
// page makes a waiting request, linked to the order, and tells the team; nothing is cancelled
// until the team accepts.
jest.setTimeout(240_000);

interface LinkedRequest {
  id: string;
  reason: string | null;
  status: string;
  answered_at: string | null;
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let ready: StockedProductAnswer;
    let placed: PlacedAnswer;

    const requestsOf = async (orderId: string) => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "order",
          fields: ["status", "cancel_requests.*"],
          filters: { id: orderId },
        });
      const [order] = JSON.parse(JSON.stringify(data)) as {
        status: string;
        cancel_requests: LinkedRequest[];
      }[];
      return order as { status: string; cancel_requests: LinkedRequest[] };
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
      placed = await placeLines(api, shop, [{ variantId: ready.variantId }]);
    });

    it("makes a waiting request linked to the order, tells the team, and cancels nothing", async () => {
      const events: { name: string; data: unknown }[] = [];
      const bus = getContainer().resolve(Modules.EVENT_BUS);
      bus.subscribe("casamia.cancel_request.created", (event) => {
        events.push(event);
        return Promise.resolve();
      });
      const before = Date.now();
      const { status, data } = await askToCancel(api, shop, placed, {
        reason: "  We're moving house sooner than planned.  ",
      });

      expect(status).toBe(201);
      expect(data).toMatchObject({ status: "placed", cancelRequest: { status: "waiting" } });
      expect(new Date((data.cancelRequest as { at: string }).at).getTime()).toBeGreaterThanOrEqual(
        before - 1000,
      );
      const order = await requestsOf(placed.orderId);
      expect(order.status).toBe("pending");
      expect(order.cancel_requests).toEqual([
        expect.objectContaining({
          reason: "We're moving house sooner than planned.",
          status: "waiting",
          answered_at: null,
        }),
      ]);
      expect(events).toEqual([
        expect.objectContaining({ data: { id: order.cancel_requests[0]?.id } }),
      ]);
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 2, reserved_quantity: 1 },
      ]);
      expect((await orderPage(api, shop, placed)).cancelRequest).toEqual(data.cancelRequest);
    });

    it("keeps a request without a reason", async () => {
      await askToCancel(api, shop, placed, { reason: "   " });
      expect((await requestsOf(placed.orderId)).cancel_requests[0]?.reason).toBeNull();
    });

    it("refuses another while one waits: already_waiting, still one request", async () => {
      await askToCancel(api, shop, placed);
      const again = await refusedWith(askToCancel(api, shop, placed));
      expect(again).toMatchObject({ status: 409, data: { code: "already_waiting" } });
      expect((await requestsOf(placed.orderId)).cancel_requests).toHaveLength(1);
    });

    it("makes one request when asked twice at once", async () => {
      await Promise.allSettled([askToCancel(api, shop, placed), askToCancel(api, shop, placed)]);
      expect((await requestsOf(placed.orderId)).cancel_requests).toHaveLength(1);
    });

    it("refuses a delivered order: delivered", async () => {
      await deliver(api, shop, placed.orderId);
      const refused = await refusedWith(askToCancel(api, shop, placed));
      expect(refused).toMatchObject({ status: 409, data: { code: "delivered" } });
      expect((await requestsOf(placed.orderId)).cancel_requests).toEqual([]);
    });

    it("refuses a cancelled order: cancelled", async () => {
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
      const refused = await refusedWith(askToCancel(api, shop, placed));
      expect(refused).toMatchObject({ status: 409, data: { code: "cancelled" } });
      expect((await requestsOf(placed.orderId)).cancel_requests).toEqual([]);
    });

    it("answers not_found for a wrong key or a wrong order, the same for both", async () => {
      const key = placed.pageKey;
      const changed = `${key.slice(0, -1)}${key.endsWith("A") ? "B" : "A"}`;
      for (const wrong of [
        { ...placed, pageKey: changed },
        { ...placed, orderId: "order_unknown" },
      ]) {
        expect(await refusedWith(askToCancel(api, shop, wrong))).toMatchObject({
          status: 404,
          data: { code: "not_found" },
        });
      }
      expect((await requestsOf(placed.orderId)).cancel_requests).toEqual([]);
    });

    it("checks the key before waiting for the order's lock", async () => {
      let release: () => void = () => undefined;
      const held = underOrderLock(
        getContainer(),
        placed.orderId,
        () =>
          new Promise<void>((resolve) => {
            release = resolve;
          }),
      );
      try {
        const key = placed.pageKey;
        const changed = `${key.slice(0, -1)}${key.endsWith("A") ? "B" : "A"}`;
        // Answered while another change holds the lock; waiting would fail this test.
        expect(
          (await refusedWith(askToCancel(api, shop, { ...placed, pageKey: changed }))).status,
        ).toBe(404);
      } finally {
        release();
        await held;
      }
    });

    it("leaves no request behind when a step after it fails", async () => {
      const later = createStep("fail-after-asking", () =>
        Promise.reject(new Error("A later step failed")),
      );
      const askThenFail = createWorkflow(
        "ask-to-cancel-then-fail",
        (input: { order_id: string; reason: string | null }) => {
          askToCancelWorkflow.runAsStep({ input });
          later();
          return new WorkflowResponse(null);
        },
      );
      const { errors } = await askThenFail(getContainer()).run({
        input: { order_id: placed.orderId, reason: "We're moving house." },
        throwOnError: false,
      });
      expect(errors.map((error) => (error.error as Error).message)).toEqual([
        "A later step failed",
      ]);
      expect(
        await getContainer()
          .resolve<CancelRequestModuleService>(CANCEL_REQUEST_MODULE)
          .listCancelRequests(),
      ).toEqual([]);
      expect((await requestsOf(placed.orderId)).cancel_requests).toEqual([]);
    });

    it("the database refusing a request leaves the other orders' requests", async () => {
      const other = await placeLines(api, shop, [{ variantId: ready.variantId }]);
      await askToCancel(api, shop, other, { reason: "We're moving house." });
      const before = await requestsOf(other.orderId);
      await whileRefused(getContainer(), { table: "cancel_request", on: "INSERT" }, async () => {
        expect(await statusOf(askToCancel(api, shop, placed))).toBe(500);
      });
      expect(await requestsOf(other.orderId)).toEqual(before);
      expect(before.cancel_requests).toHaveLength(1);
      expect((await requestsOf(placed.orderId)).cancel_requests).toEqual([]);
    });

    it("refuses a reason over 1,000 characters, or not a text: 400 invalid", async () => {
      for (const reason of ["x".repeat(1_001), 42]) {
        expect(await refusedWith(askToCancel(api, shop, placed, { reason }))).toMatchObject({
          status: 400,
          data: { code: "invalid" },
        });
      }
      expect((await askToCancel(api, shop, placed, { reason: "ب".repeat(1_000) })).status).toBe(
        201,
      );
    });
  },
});
