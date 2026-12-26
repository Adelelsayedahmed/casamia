import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { keyHash } from "../../src/lib/order-key";
import { PAYMENT_REQUEST_MODULE } from "../../src/modules/payment-request";
import type PaymentRequestModuleService from "../../src/modules/payment-request/service";
import { PAYMENT_REQUEST_CREATED } from "../../src/workflows/request-payment";
import {
  addPriced,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  payPath,
  type PlacedAnswer,
  placeLines,
  placePaidOnline,
  recordPayment,
  refusedWith,
  requestIn,
  requestPayment,
  setFees,
  type Shop,
  single,
  statusOf,
  toldPanel,
  whileRefused,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmail } from "../mailpit";
import { usePaymob } from "../paymob";

// T064, T068 (feature 004), US2, FR-007 to FR-009, contracts/admin-api.md, contracts/money.md
// (examples 2, 4 and 5), data-model.md D31, D34: the team asks for a payment on a cash-on-delivery
// order from the "Casamia order" panel, changes it, and records it when paid at the showroom.
jest.setTimeout(300_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let placed: PlacedAnswer;

    const settings = (body: Record<string, unknown>) =>
      api.post("/admin/casamia-settings", body, shop.admin);
    const linkStatus = async (link: string) =>
      (await api.get<{ status: string }>(payPath(link), shop.store())).data.status;
    /** The day `days` after today, in Egypt. */
    const dayFromToday = (days: number) =>
      new Date(Date.parse(egyptDay(new Date())) + days * 86_400_000).toISOString().slice(0, 10);
    /** The order's requests as they are kept, oldest first. */
    const keptOf = async (orderId: string) => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "order",
          fields: [
            "payment_requests.*",
            "payment_requests.payment_collection.amount",
            "payment_requests.payment_collection.status",
          ],
          filters: { id: orderId },
        });
      const [order] = JSON.parse(JSON.stringify(data)) as [
        {
          payment_requests: {
            amount: number;
            status: string;
            key_hash: string;
            created_by: string;
            created_at: string;
            payment_collection: { amount: number; status: string };
          }[];
        },
      ];
      return order.payment_requests.sort((a, b) => a.created_at.localeCompare(b.created_at));
    };

    // Example 2's order: 85,158, cash on delivery.
    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      variantId = (await addPriced(api, shop, "Sahel sofa", 83_658)).variantId;
      placed = await placeLines(api, shop, [{ variantId }]);
      await toldPanel(api, shop, placed.orderId);
    });

    describe("what it offers", () => {
      it("30% of the total, rounded to the pound, for 7 days (example 2)", async () => {
        const { money } = await orderPanel(api, shop, placed.orderId);
        expect(money).toMatchObject({
          request: null,
          offer: { amount: 25_547, sharePercent: 30, linkDays: 7 },
          can: { request: true },
        });
      });

      it("never more than what is still to pay (example 4)", async () => {
        const { data } = await recordPayment(api, shop, placed.orderId, { amount: 75_158 });
        expect(data.money.offer?.amount).toBe(10_000);
      });

      it("the owner's own share and days (example 5: 302 at 30% of 1,005)", async () => {
        await settings({ paymentSharePercent: 25, paymentLinkDays: 3 });
        const { money } = await orderPanel(api, shop, placed.orderId);
        // 25% of 85,158 is 21,289.5: up to 21,290.
        expect(money.offer).toEqual({ amount: 21_290, sharePercent: 25, linkDays: 3 });
        const { data } = await requestPayment(api, shop, placed.orderId, 21_290);
        expect(requestIn(data).until).toBe(dayFromToday(3));
      });

      it("nothing on an order paid online, paid in full or cancelled", async () => {
        const online = await placePaidOnline(api, shop, paymob, [{ variantId }]);
        await recordPayment(api, shop, placed.orderId, { amount: 85_158 });
        const cancelled = await placeLines(api, shop, [{ variantId }]);
        await api.post(`/admin/orders/${cancelled.orderId}/cancel`, {}, shop.admin);
        for (const [{ orderId }, code] of [
          [online, "online_order"],
          [placed, "nothing_to_pay"],
          [cancelled, "cancelled"],
        ] as const) {
          expect((await orderPanel(api, shop, orderId)).money).toMatchObject({
            offer: null,
            can: { request: false },
          });
          expect(await refusedWith(requestPayment(api, shop, orderId, 1))).toMatchObject({
            status: 409,
            data: { code },
          });
          expect(await keptOf(orderId)).toEqual([]);
        }
      });
    });

    describe("asking", () => {
      it("keeps the request with its link's hash, its own collection and who asked", async () => {
        const { status, data } = await requestPayment(api, shop, placed.orderId, 25_547);
        expect(status).toBe(201);
        const request = requestIn(data);
        expect(request).toMatchObject({
          amount: 25_547,
          status: "waiting",
          until: dayFromToday(7),
          askedBy: OWNER_ENV.ADMIN_EMAIL,
        });
        expect(egyptDay(new Date(request.askedAt))).toBe(egyptDay(new Date()));
        // Nothing is paid by asking.
        expect(data.money).toMatchObject({ payments: [], paid: 0, stillToPay: 85_158 });
        expect(await orderPanel(api, shop, placed.orderId)).toEqual(data);

        const [, , , id, key] = new URL(request.link).pathname.split("/");
        expect(request.link).toBe(`http://localhost:3000/en/pay/${request.id}/${String(key)}`);
        expect(id).toBe(request.id);
        expect(single(await keptOf(placed.orderId))).toMatchObject({
          amount: 25_547,
          status: "waiting",
          key_hash: keyHash(String(key)),
          created_by: expect.stringMatching(/^user_/),
          payment_collection: { amount: 25_547, status: "not_paid" },
        });
      });

      it("shows on the order's page while its link works (US5)", async () => {
        expect((await orderPage(api, shop, placed)).payment.request).toBeNull();
        const request = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        const shown = (await orderPage(api, shop, placed)).payment.request;
        expect(shown).toEqual({
          id: request.id,
          key: request.link.split("/").at(-1),
          amount: 25_547,
          until: request.until,
        });
      });

      it("writes the WhatsApp message to the order's mobile, in the order's language", async () => {
        const arabic = await placeLines(api, shop, [{ variantId }], { locale: "ar" });
        for (const [{ orderId, number }, text] of [
          [placed, "The rest, EGP 59,611, you pay on delivery."],
          [arabic, "والباقي، 59,611 ج.م، تدفعه عند الاستلام."],
        ] as const) {
          const request = requestIn((await requestPayment(api, shop, orderId, 25_547)).data);
          const url = new URL(request.whatsapp);
          expect(url.origin).toBe("https://wa.me");
          expect(url.pathname).toMatch(/^\/20\d{10}$/);
          const message = url.searchParams.get("text") as string;
          expect(message).toContain(text);
          expect(message).toContain(String(number));
          expect(message).toContain(request.link);
        }
        const inArabic = requestIn(await orderPanel(api, shop, arabic.orderId));
        expect(inArabic.link).toContain("/ar/pay/");
      });

      it("takes any whole amount from 1 to what is still to pay, and refuses the rest", async () => {
        for (const amount of [1, 85_158]) {
          expect((await requestPayment(api, shop, placed.orderId, amount)).status).toBe(201);
        }
        for (const amount of [0, -1, 10.5, "100", null]) {
          const { status, data } = await refusedWith(
            requestPayment(api, shop, placed.orderId, amount),
          );
          expect([amount, status, data.code]).toEqual([amount, 400, "invalid"]);
        }
        expect(await refusedWith(requestPayment(api, shop, placed.orderId, 85_159))).toMatchObject({
          status: 409,
          data: { code: "too_much" },
        });
        expect(await refusedWith(requestPayment(api, shop, "order_unknown", 1))).toMatchObject({
          status: 404,
          data: { code: "not_found" },
        });
        // The refused ones left the waiting request as it was.
        expect(requestIn(await orderPanel(api, shop, placed.orderId))).toMatchObject({
          amount: 85_158,
          status: "waiting",
        });
      });

      it("again replaces the waiting one: its link and its collection end", async () => {
        const first = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        const second = requestIn((await requestPayment(api, shop, placed.orderId, 20_000)).data);
        expect(second.link).not.toBe(first.link);
        expect(await linkStatus(first.link)).toBe("replaced");
        expect(await linkStatus(second.link)).toBe("waiting");
        expect(
          (await keptOf(placed.orderId)).map((r) => [
            r.amount,
            r.status,
            r.payment_collection.status,
          ]),
        ).toEqual([
          [25_547, "replaced", "canceled"],
          [20_000, "waiting", "not_paid"],
        ]);
      });

      it("that can't be kept leaves nothing behind, and the one before it still works", async () => {
        const first = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        const kept = await keptOf(placed.orderId);
        // The database refuses the new request's link to its order.
        const pg = getContainer().resolve(ContainerRegistrationKeys.PG_CONNECTION);
        const { rows } = await pg.raw<{ rows: { tablename: string }[] }>(
          "SELECT tablename FROM pg_tables WHERE tablename LIKE 'order%payment_request%'",
        );
        const table = single(rows).tablename;
        await pg.raw(
          "CREATE FUNCTION refuse_link() RETURNS trigger AS $$ BEGIN " +
            "RAISE EXCEPTION 'The database refused the link'; END $$ LANGUAGE plpgsql",
        );
        await pg.raw(
          `CREATE TRIGGER refuse_link BEFORE INSERT ON "${table}" FOR EACH ROW EXECUTE FUNCTION refuse_link()`,
        );
        try {
          expect(await statusOf(requestPayment(api, shop, placed.orderId, 20_000))).toBe(500);
        } finally {
          await pg.raw(`DROP TRIGGER refuse_link ON "${table}"; DROP FUNCTION refuse_link()`);
        }
        const requests =
          getContainer().resolve<PaymentRequestModuleService>(PAYMENT_REQUEST_MODULE);
        expect((await requests.listPaymentRequests()).map((r) => r.id)).toEqual([first.id]);
        expect(await keptOf(placed.orderId)).toEqual(kept);
        expect(await linkStatus(first.link)).toBe("waiting");
      });

      it("twice at once leaves one waiting (SC-003)", async () => {
        await Promise.all([
          requestPayment(api, shop, placed.orderId, 25_547),
          requestPayment(api, shop, placed.orderId, 20_000),
        ]);
        expect((await keptOf(placed.orderId)).map((r) => r.status).sort()).toEqual([
          "replaced",
          "waiting",
        ]);
      });

      it("emails “Payment requested” once, in the order's language, with the link", async () => {
        const customer = freshAddress("karim");
        const order = await placeLines(api, shop, [{ variantId }], {
          email: customer,
          locale: "ar",
        });
        const request = requestIn((await requestPayment(api, shop, order.orderId, 25_547)).data);
        const subject = `دفعة لبدء تنفيذ طلبك ${String(order.number)}`;
        const [email] = (await waitForEmail(customer, subject)) as [Email];
        expect(email.HTML).toMatch(/<html lang="ar" dir="rtl"/);
        expect(email.HTML).toContain(`href="${request.link}"`);
        expect(email.HTML).toContain(`/ar/orders/${order.orderId}/${order.pageKey}`);
        // The same event again sends nothing.
        await getContainer()
          .resolve(Modules.EVENT_BUS)
          .emit({
            name: PAYMENT_REQUEST_CREATED,
            data: { id: order.orderId, request_id: request.id },
          });
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        expect((await emailsTo(customer)).filter((e) => e.Subject === subject)).toHaveLength(1);
      });
    });

    describe("paid at the showroom", () => {
      it("records the request's amount, turns it paid and ends its link (scenario 6)", async () => {
        const { id, link } = requestIn(
          (await requestPayment(api, shop, placed.orderId, 25_547)).data,
        );
        const { status, data } = await api.post<Awaited<ReturnType<typeof orderPanel>>>(
          `/admin/orders/${placed.orderId}/payments`,
          { way: "card_machine", paidOn: egyptDay(new Date()), requestId: id },
          shop.admin,
        );
        expect(status).toBe(201);
        expect(data.money).toMatchObject({
          payments: [{ way: "card_machine", amount: 25_547 }],
          request: { id, status: "paid" },
          paid: 25_547,
          stillToPay: 59_611,
        });
        expect(await linkStatus(link)).toBe("paid");
        expect((await orderPage(api, shop, placed)).payment.request).toBeNull();
      });

      it("says which request it paid; removed as a mistake, the request has ended", async () => {
        const first = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        const { data } = await api.post<Awaited<ReturnType<typeof orderPanel>>>(
          `/admin/orders/${placed.orderId}/payments`,
          { way: "cash_showroom", paidOn: egyptDay(new Date()), requestId: first.id },
          shop.admin,
        );
        const paid = single(data.money.payments);
        expect(paid.requestedOn).toEqual(expect.any(String));
        const removed = await api.delete<Awaited<ReturnType<typeof orderPanel>>>(
          `/admin/orders/${placed.orderId}/payments/${paid.id}`,
          shop.admin,
        );
        expect(removed.data.money).toMatchObject({
          payments: [{ id: paid.id, requestedOn: paid.requestedOn }],
          request: { id: first.id, status: "ended" },
          paid: 0,
          stillToPay: 85_158,
          can: { request: true },
        });
        expect(await linkStatus(first.link)).toBe("ended");
        // Another payment, not taken on a request, says none.
        const other = await recordPayment(api, shop, placed.orderId, { amount: 1 });
        expect(other.data.money.payments.at(-1)).toMatchObject({ requestedOn: null });
      });

      it("refuses a request no longer waiting, and an amount beside one", async () => {
        const first = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        await requestPayment(api, shop, placed.orderId, 20_000);
        const pay = (body: Record<string, unknown>) =>
          refusedWith(
            api.post(
              `/admin/orders/${placed.orderId}/payments`,
              { way: "cash_showroom", paidOn: egyptDay(new Date()), ...body },
              shop.admin,
            ),
          );
        expect(await pay({ requestId: first.id })).toMatchObject({
          status: 409,
          data: { code: "request_ended" },
        });
        for (const body of [{ requestId: first.id, amount: 1 }, {}]) {
          expect(await pay(body)).toMatchObject({ status: 400, data: { code: "invalid" } });
        }
        expect((await orderPanel(api, shop, placed.orderId)).money.paid).toBe(0);
      });

      it("another payment keeps the link while its amount is still to pay, and ends it after", async () => {
        const { link } = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        await recordPayment(api, shop, placed.orderId, { amount: 59_611 });
        expect(await linkStatus(link)).toBe("waiting");
        await recordPayment(api, shop, placed.orderId, { amount: 1 });
        expect(await linkStatus(link)).toBe("ended");
        expect(single(await keptOf(placed.orderId)).payment_collection.status).toBe("canceled");
      });

      it("the cash collected on delivery ends it too", async () => {
        const { link } = requestIn((await requestPayment(api, shop, placed.orderId, 25_547)).data);
        await deliver(api, shop, placed.orderId);
        expect(await linkStatus(link)).toBe("ended");
      });
    });

    describe("a request the database refuses", () => {
      it("is not made, and the other orders' requests stay, their links working", async () => {
        const other = await placeLines(api, shop, [{ variantId }]);
        const { link } = requestIn((await requestPayment(api, shop, other.orderId, 25_547)).data);
        const before = await keptOf(other.orderId);
        await whileRefused(getContainer(), { table: "payment_request", on: "INSERT" }, async () => {
          expect(await statusOf(requestPayment(api, shop, placed.orderId, 25_547))).toBe(500);
        });
        expect(await keptOf(other.orderId)).toEqual(before);
        expect(await linkStatus(link)).toBe("waiting");
        expect(await keptOf(placed.orderId)).toEqual([]);
      });
    });

    describe("without an admin session", () => {
      it("is refused, and nothing is asked", async () => {
        const path = `/admin/orders/${placed.orderId}/payment-requests`;
        expect(await statusOf(api.post(path, { amount: 1 }))).toBe(401);
        expect(await keptOf(placed.orderId)).toEqual([]);
      });
    });
  },
});
