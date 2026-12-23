import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { CANCEL_REQUEST_MODULE } from "../../src/modules/cancel-request";
import type CancelRequestModuleService from "../../src/modules/cancel-request/service";
import {
  addStocked,
  askToCancel,
  type HttpClient,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
  stockOf,
  type StockedProductAnswer,
  waitingRequest,
} from "../helpers";

// T074, US4, FR-023, research R15, R16, data-model.md D20: the team answers a request on the
// "Casamia order" panel. Accept cancels the order with Medusa's own cancel; Decline keeps it going,
// and the customer may ask again. Only a waiting request is answered.
jest.setTimeout(240_000);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let ready: StockedProductAnswer;
    let placed: PlacedAnswer;
    let requestId: string;

    const answer = (id: string, how: "accept" | "decline") =>
      api.post<{ status: string; cancelRequest: unknown }>(
        `/admin/cancel-requests/${id}/${how}`,
        {},
        shop.admin,
      );
    const requests = () =>
      getContainer()
        .resolve<CancelRequestModuleService>(CANCEL_REQUEST_MODULE)
        .listCancelRequests({}, { order: { created_at: "ASC" } });

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      ready = await addStocked(api, shop, "Aswan armchair", { stock: 2, backorder: false });
      placed = await placeLines(api, shop, [{ variantId: ready.variantId }]);
      await askToCancel(api, shop, placed, { reason: "We're moving house." });
      requestId = ((await waitingRequest(api, shop, placed.orderId)) as { id: string }).id;
    });

    it("shows the waiting request on the panel, with its reason and day", async () => {
      expect(await waitingRequest(api, shop, placed.orderId)).toEqual({
        id: requestId,
        reason: "We're moving house.",
        at: expect.any(String),
      });
    });

    it("accepts: Medusa cancels the order, its stock comes back, the request is accepted", async () => {
      const before = Date.now();
      const { status, data } = await answer(requestId, "accept");
      expect(status).toBe(200);
      expect(data).toMatchObject({ status: "cancelled", cancelRequest: null });

      const [request] = await requests();
      expect(request?.status).toBe("accepted");
      expect((request?.answered_at as Date).getTime()).toBeGreaterThanOrEqual(before - 1000);
      expect(await orderPage(api, shop, placed)).toMatchObject({
        status: "cancelled",
        cancelRequest: { status: "accepted" },
      });
      expect(await stockOf(getContainer(), ready.variantId)).toEqual([
        { stocked_quantity: 2, reserved_quantity: 0 },
      ]);
    });

    it("declines: the order goes on, and the customer may ask again", async () => {
      const declined = await answer(requestId, "decline");
      expect(declined.data).toMatchObject({ status: "placed", cancelRequest: null });
      const [request] = await requests();
      expect(request).toMatchObject({ status: "declined" });
      expect(request?.answered_at).not.toBeNull();
      expect(await orderPage(api, shop, placed)).toMatchObject({
        status: "placed",
        cancelRequest: { status: "declined" },
      });

      expect((await askToCancel(api, shop, placed)).status).toBe(201);
      expect((await requests()).map((r) => r.status)).toEqual(["declined", "waiting"]);
    });

    it("emits casamia.cancel_request.declined with the request on Decline", async () => {
      const events: unknown[] = [];
      getContainer()
        .resolve(Modules.EVENT_BUS)
        .subscribe("casamia.cancel_request.declined", (event) => {
          events.push((event as { data: unknown }).data);
          return Promise.resolve();
        });
      await answer(requestId, "decline");
      expect(events).toEqual([{ id: requestId }]);
    });

    it("answers only a waiting request: 400, nothing changes", async () => {
      await answer(requestId, "decline");
      for (const how of ["accept", "decline"] as const) {
        const refused = await refusedWith(answer(requestId, how));
        expect(refused.status).toBe(400);
        expect(refused.data.message).toBe("Only a waiting request can be answered");
      }
      expect((await orderPage(api, shop, placed)).status).toBe("placed");
      expect((await requests()).map((r) => r.status)).toEqual(["declined"]);
    });

    it("counts the request as accepted when Medusa's own Cancel order cancels the order", async () => {
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
      expect((await requests()).map((r) => r.status)).toEqual(["accepted"]);
      expect(await waitingRequest(api, shop, placed.orderId)).toBeNull();
    });

    it("refuses Mark delivered while the request waits, and allows it once answered", async () => {
      const refused = await refusedWith(
        api.post(`/admin/orders/${placed.orderId}/mark-delivered`, {}, shop.admin),
      );
      expect(refused.status).toBe(400);
      expect(refused.data.message).toBe("Answer the cancellation request first");
      await answer(requestId, "decline");
      expect(
        (await api.post(`/admin/orders/${placed.orderId}/mark-delivered`, {}, shop.admin)).status,
      ).toBe(200);
    });

    it("answers no request on an order Medusa's own buttons delivered, and hides it", async () => {
      const { data } = await api.get<{ order: { items: { id: string; quantity: number }[] } }>(
        `/admin/orders/${placed.orderId}?fields=items.id,items.quantity`,
        shop.admin,
      );
      await api.post(
        `/admin/orders/${placed.orderId}/fulfillments`,
        { items: data.order.items.map((item) => ({ id: item.id, quantity: item.quantity })) },
        shop.admin,
      );
      const { data: fulfilled } = await api.get<{ order: { fulfillments: { id: string }[] } }>(
        `/admin/orders/${placed.orderId}?fields=fulfillments.id`,
        shop.admin,
      );
      const [delivery] = fulfilled.order.fulfillments as [{ id: string }];
      await api.post(
        `/admin/orders/${placed.orderId}/fulfillments/${delivery.id}/mark-as-delivered`,
        {},
        shop.admin,
      );

      for (const how of ["accept", "decline"] as const) {
        const refused = await refusedWith(answer(requestId, how));
        expect(refused.status).toBe(400);
        expect(refused.data.message).toBe("This order is already delivered");
      }
      expect((await requests()).map((r) => r.status)).toEqual(["waiting"]);
      expect(await waitingRequest(api, shop, placed.orderId)).toBeNull();
    });

    it("answers no request left waiting on a cancelled order, and hides it", async () => {
      await answer(requestId, "accept");
      // The state a request made at the same moment as Medusa's own Cancel order could leave.
      const [late] = await getContainer()
        .resolve<CancelRequestModuleService>(CANCEL_REQUEST_MODULE)
        .createCancelRequests([{ reason: null, status: "waiting" }]);
      await getContainer()
        .resolve(ContainerRegistrationKeys.LINK)
        .create({
          [Modules.ORDER]: { order_id: placed.orderId },
          [CANCEL_REQUEST_MODULE]: { cancel_request_id: late?.id as string },
        });

      for (const how of ["accept", "decline"] as const) {
        const refused = await refusedWith(answer(late?.id as string, how));
        expect(refused.status).toBe(400);
        expect(refused.data.message).toBe("This order is cancelled");
      }
      expect((await requests()).map((r) => r.status)).toEqual(["accepted", "waiting"]);
      expect(await waitingRequest(api, shop, placed.orderId)).toBeNull();
    });

    it("answers 404 for a request that does not exist", async () => {
      expect((await refusedWith(answer("creq_unknown", "accept"))).status).toBe(404);
    });

    it("removes the order's requests when its links go, as Medusa does when the order goes", async () => {
      await getContainer()
        .resolve(ContainerRegistrationKeys.LINK)
        .delete({ [Modules.ORDER]: { order_id: placed.orderId } });
      expect(await requests()).toEqual([]);
    });

    describe("without an admin session", () => {
      it("is refused, and the request still waits", async () => {
        for (const how of ["accept", "decline"]) {
          expect(await statusOf(api.post(`/admin/cancel-requests/${requestId}/${how}`, {}))).toBe(
            401,
          );
        }
        expect((await requests()).map((r) => r.status)).toEqual(["waiting"]);
      });
    });
  },
});
