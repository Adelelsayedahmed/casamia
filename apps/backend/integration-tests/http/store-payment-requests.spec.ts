import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import paymentRequestsExpireJob from "../../src/jobs/payment-requests-expire";
import paymobInquiryJob from "../../src/jobs/paymob-inquiry";
import { payPage } from "../../src/lib/pay-page";
import { PAYMENT_REQUEST_MODULE } from "../../src/modules/payment-request";
import type PaymentRequestModuleService from "../../src/modules/payment-request/service";
import { readRequest, type RequestToPay } from "../../src/workflows/request-payment/read";
import {
  addPriced,
  askToCancel,
  defined,
  editOrder,
  type HttpClient,
  lineIds,
  openShop,
  orderPage,
  orderPanel,
  type PanelAnswer,
  payPath,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  refusedWith,
  requestIn,
  requestPayment,
  setFees,
  type Shop,
  single,
  until,
  waitingRequest,
  whileRefused,
  insideOneWindow,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmail } from "../mailpit";
import { usePaymob } from "../paymob";

// T065, T066 (feature 004), US2, FR-008 to FR-012, FR-022, FR-023, contracts/store-api.md "Payment
// requests", contracts/paymob.md "Handle once", research R7, R9: the link the customer pays
// through, Paymob's answer about it, and the link's end. contracts/money.md examples 2 and 19.
jest.setTimeout(300_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;
    let customer: string;
    let team: string;
    let placed: PlacedAnswer;
    let link: string;
    let requestId: string;
    let warnings: string[];

    const page = async (of = link) =>
      (await api.get<Record<string, unknown>>(payPath(of), shop.store())).data;
    const pay = (of = link) =>
      api.post<{ paymobUrl: string; until: string }>(`${payPath(of)}/pay`, {}, shop.store());
    const state = async (of = link) =>
      (await api.get<{ state: string }>(`${payPath(of)}/payment`, shop.store())).data.state;
    const panel = () => orderPanel(api, shop, placed.orderId);
    const requests = () =>
      getContainer().resolve<PaymentRequestModuleService>(PAYMENT_REQUEST_MODULE);
    const cancel = () => api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
    /** The request's attempts at Paymob, as their sessions keep them. */
    const sessions = async (id = requestId) => {
      const { data } = await getContainer()
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
          entity: "payment_request",
          fields: ["payment_collection.payment_sessions.*"],
          filters: { id },
        });
      return (
        data as unknown as [
          {
            payment_collection: {
              payment_sessions: {
                id: string;
                status: string;
                amount: number;
                data: Record<string, unknown>;
              }[];
            };
          },
        ]
      )[0].payment_collection.payment_sessions;
    };
    /** Moves the open attempt's start `seconds` into the past (its end with it). */
    const age = async (seconds: number, status = "pending") => {
      const session = single((await sessions()).filter((s) => s.status === status));
      const until = new Date(Date.parse(session.data.expires_at as string) - seconds * 1_000);
      await getContainer()
        .resolve(Modules.PAYMENT)
        .updatePaymentSession({
          id: session.id,
          amount: session.amount,
          currency_code: "egp",
          data: { ...session.data, expires_at: until.toISOString() },
        });
    };
    /** Moves the link's end into the past. */
    const runOut = () =>
      requests().updatePaymentRequests({ id: requestId, expires_at: new Date(Date.now() - 1_000) });
    const ask = async (amount: number) => {
      const request = requestIn((await requestPayment(api, shop, placed.orderId, amount)).data);
      return request;
    };

    // Example 2: 25,547 asked for on an order of 85,158.
    beforeEach(async () => {
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      variantId = (await addPriced(api, shop, "Sahel sofa", 83_658)).variantId;
      customer = freshAddress("karim");
      placed = await placeLines(api, shop, [{ variantId }], { email: customer });
      ({ link, id: requestId } = await ask(25_547));
      warnings = [];
      const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
      jest.spyOn(logger, "warn").mockImplementation((message: unknown) => {
        warnings.push(String(message));
      });
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    describe("the link's page", () => {
      it("says who, how much, until when and what is left, never what was ordered", async () => {
        const request = requestIn(await panel());
        const answer = await page();
        expect(answer).toEqual({
          orderNumber: placed.number,
          orderPage: { id: placed.orderId, key: placed.pageKey },
          name: "Mona",
          amount: 25_547,
          rest: 59_611,
          until: request.until,
          locale: "en",
          status: "waiting",
          ways: expect.arrayContaining(["card"]),
        });
        expect(JSON.stringify(answer)).not.toContain("Sahel");
      });

      it("answers the same 404 for a wrong id and a wrong key, on every route", async () => {
        const [, , , id, key] = payPath(link).split("/");
        const other = `${String(key).slice(0, -1)}${String(key).endsWith("A") ? "B" : "A"}`;
        const answers: unknown[] = [];
        for (const path of [`preq_unknown/${String(key)}`, `${String(id)}/${other}`]) {
          const at = `/store/payment-requests/${path}`;
          for (const ask of [
            () => api.get(at, shop.store()),
            () => api.get(`${at}/payment`, shop.store()),
            () => api.post(`${at}/pay`, {}, shop.store()),
          ]) {
            const { status, data } = await refusedWith(ask());
            answers.push([status, data]);
          }
        }
        expect(new Set(answers.map((a) => JSON.stringify(a))).size).toBe(1);
        expect(answers[0]).toEqual([
          404,
          { code: "not_found", message: "This payment link was not found" },
        ]);
      });
    });

    describe("paying", () => {
      it("opens Paymob's page for the request's amount, the same one while it is open", async () => {
        const { status, data } = await pay();
        expect(status).toBe(201);
        const intention = await paymob.intention(data.paymobUrl);
        expect(intention).toMatchObject({
          amount: 2_554_700,
          currency: "EGP",
          items: [{ name: `Payment for order ${String(placed.number)}`, amount: 2_554_700 }],
          redirection_url: `${link}/done`,
          billing_data: { email: customer },
        });
        expect((await pay()).data).toEqual(data);
        expect(await sessions()).toHaveLength(1);
        expect(await state()).toBe("pending");
      });

      it("paid: on the order once, the request paid, both told once (scenario 4, SC-003)", async () => {
        expect(await state()).toBe("none");
        const { paymobUrl } = (await pay()).data;
        const notice = await paymob.pay(api, paymobUrl);
        // Paymob sends its notice again, twice at once.
        await Promise.all([paymob.send(api, notice), paymob.send(api, notice)]);

        expect(await state()).toBe("paid");
        expect(await page()).toMatchObject({ status: "paid", rest: 59_611 });
        const { money } = await panel();
        expect(money).toMatchObject({
          payments: [
            {
              way: "online",
              amount: 25_547,
              online: { reference: notice.transaction.id },
              requestedOn: expect.any(String),
            },
          ],
          request: { id: requestId, status: "paid" },
          paid: 25_547,
          stillToPay: 59_611,
          owedBack: 0,
        });
        expect((await orderPage(api, shop, placed)).payment).toMatchObject({
          paid: 25_547,
          stillToPay: 59_611,
          request: null,
        });
        // Medusa's own order page counts it.
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "order", fields: ["summary.*"], filters: { id: placed.orderId } });
        const [order] = JSON.parse(JSON.stringify(data)) as [{ summary: { paid_total: number } }];
        expect(order.summary.paid_total).toBe(25_547);

        const received = `We received your payment for order ${String(placed.number)}`;
        const [email] = (await waitForEmail(customer, received)) as [Email];
        expect(email.Text).toContain("EGP 59,611");
        const paid = `Requested payment paid: order ${String(placed.number)}`;
        const [told] = (await waitForEmail(team, paid)) as [Email];
        expect(told.HTML).toContain(`/app/orders/${placed.orderId}`);
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        expect((await emailsTo(customer)).filter((e) => e.Subject === received)).toHaveLength(1);
        expect((await emailsTo(team)).filter((e) => e.Subject === paid)).toHaveLength(1);
      });

      it("the whole order: the cash to collect is cancelled, nothing is left to pay", async () => {
        ({ link, id: requestId } = await ask(85_158));
        await paymob.pay(api, (await pay()).data.paymobUrl);
        expect((await panel()).money).toMatchObject({ paid: 85_158, stillToPay: 0, owedBack: 0 });
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "order",
            fields: ["payment_collections.payments.*"],
            filters: { id: placed.orderId },
          });
        const [order] = data as unknown as [
          { payment_collections: { payments: { provider_id: string; canceled_at: unknown }[] }[] },
        ];
        const cash = order.payment_collections
          .flatMap((c) => c.payments)
          .filter((p) => p.provider_id === "pp_system_default");
        expect(single(cash).canceled_at).not.toBeNull();
      });

      it("declined: failed, and the customer tries again with a new page", async () => {
        const first = (await pay()).data.paymobUrl;
        const declined = await paymob.decline(api, first);
        expect(await state()).toBe("failed");
        // The same notice again changes nothing.
        await paymob.send(api, declined);
        const second = (await pay()).data.paymobUrl;
        expect(second).not.toBe(first);
        await paymob.pay(api, second);
        expect((await panel()).money.paid).toBe(25_547);
      });

      it("refuses a request paid, replaced or ended, with what the page shows now", async () => {
        const ended = async (status: string, of = link) => {
          const answer = await refusedWith(pay(of));
          expect(answer).toMatchObject({ status: 409, data: { code: "ended", page: { status } } });
        };
        const newer = await ask(20_000);
        await ended("replaced");
        await cancel();
        await ended("ended", newer.link);
        placed = await placeLines(api, shop, [{ variantId }]);
        ({ link, id: requestId } = await ask(25_547));
        await runOut();
        await ended("ended");
        ({ link, id: requestId } = await ask(25_547));
        await paymob.pay(api, (await pay()).data.paymobUrl);
        await ended("paid");
      });

      it("Paymob unreachable: online_unavailable, and nothing is kept", async () => {
        await paymob.settings({ outage: true });
        expect(await refusedWith(pay())).toMatchObject({
          status: 503,
          data: { code: "online_unavailable" },
        });
        await paymob.settings({ outage: false });
        expect(await sessions()).toEqual([]);
        expect((await pay()).status).toBe(201);
      });

      it("paying online switched off: no ways to show, and online_unavailable", async () => {
        const { data } = await pay();
        await age(21);
        const key = process.env.PAYMOB_SECRET_KEY;
        process.env.PAYMOB_SECRET_KEY = "";
        try {
          expect((await page()).ways).toEqual([]);
          expect(await refusedWith(pay())).toMatchObject({
            status: 503,
            data: { code: "online_unavailable" },
          });
          expect(await state()).toBe("pending");
        } finally {
          process.env.PAYMOB_SECRET_KEY = key;
        }
        expect(data.paymobUrl).toContain("clientSecret=");
      });

      it("refuses once its order is cancelled, even before its request is ended", async () => {
        await getContainer().resolve(Modules.ORDER).cancel(placed.orderId);
        expect((await requests().retrievePaymentRequest(requestId)).status).toBe("waiting");
        expect((await page()).status).toBe("ended");
        expect(await refusedWith(pay())).toMatchObject({
          status: 409,
          data: { code: "ended", page: { status: "ended" } },
        });
        expect(await sessions()).toEqual([]);
      });

      // The review of phase 8 of feature 005: the customer could still pay the 25,547.
      it("ends once the Owner's edit leaves less to pay than it asks for", async () => {
        const { paymobUrl } = (await pay()).data;
        const line = defined((await lineIds(api, shop, placed.orderId)).get(variantId), "its line");
        const priced = (unit_price: number) =>
          editOrder(api, shop, placed.orderId, (edit) =>
            api.post(`${edit}/items/item/${line}`, { quantity: 1, unit_price }, shop.admin),
          );
        // 25,547 is still to pay with the delivery: exactly what was asked for.
        await priced(24_047);
        await until(panel, ({ money }) => money.stillToPay === 25_547);
        expect(await page()).toMatchObject({ status: "waiting", amount: 25_547, rest: 0 });
        const before = (await readRequest(getContainer(), requestId)) as RequestToPay;
        await priced(20_000);
        // Even before the request itself is ended, its page says so.
        expect(await payPage(getContainer(), before)).toMatchObject({
          status: "ended",
          rest: 21_500,
        });
        const ended = await until(
          () => requests().retrievePaymentRequest(requestId),
          ({ status }) => status !== "waiting",
        );
        expect(ended.status).toBe("ended");
        expect((await panel()).money).toMatchObject({ stillToPay: 21_500 });
        expect(await refusedWith(pay())).toMatchObject({
          data: { code: "link_ended", page: { status: "ended", rest: 21_500 } },
        });
        expect(paymobUrl).toBeTruthy();
      });

      it("10 an hour per request", async () => {
        await insideOneWindow();
        for (let i = 0; i < 10; i++) await pay();
        expect(await refusedWith(pay())).toMatchObject({
          status: 429,
          data: { code: "too_many" },
        });
      });

      it("asked where it stands 240 times an hour per request", async () => {
        await insideOneWindow();
        for (let i = 0; i < 240; i++) await state();
        expect(await refusedWith(api.get(`${payPath(link)}/payment`, shop.store()))).toMatchObject({
          status: 429,
          data: { code: "too_many" },
        });
      });
    });

    describe("paid after its link ended", () => {
      it("replaced meanwhile: counts towards the order (example 19)", async () => {
        const { paymobUrl } = (await pay()).data;
        const newer = await ask(25_547);
        await paymob.pay(api, (await pay(newer.link)).data.paymobUrl);
        await paymob.pay(api, paymobUrl);
        expect((await panel()).money).toMatchObject({
          paid: 51_094,
          stillToPay: 34_064,
          owedBack: 0,
        });
        expect((await page()).status).toBe("paid");
      });

      it("ends a newer request for more than is then left to pay", async () => {
        const { paymobUrl } = (await pay()).data;
        const newer = await ask(85_158);
        await paymob.pay(api, paymobUrl);
        expect((await page(newer.link)).status).toBe("ended");
      });

      it("on an order cancelled meanwhile: recorded, owed back, still cancelled (FR-012)", async () => {
        const { paymobUrl } = (await pay()).data;
        await cancel();
        await paymob.pay(api, paymobUrl);
        const after: PanelAnswer = await panel();
        expect(after).toMatchObject({
          status: "cancelled",
          money: { paid: 25_547, stillToPay: 0, owedBack: 25_547 },
        });
        const [told] = (await waitForEmail(
          team,
          `Money to refund: order ${String(placed.number)}`,
        )) as [Email];
        expect(told.Text).toContain("EGP 25,547");
      });

      it("paid twice on one page (two tabs): both recorded", async () => {
        const { paymobUrl } = (await pay()).data;
        await paymob.pay(api, paymobUrl);
        await paymob.pay(api, paymobUrl);
        expect((await panel()).money).toMatchObject({ paid: 51_094, stillToPay: 34_064 });
      });

      it("recorded at the showroom while Paymob's page was open: both count", async () => {
        const { paymobUrl } = (await pay()).data;
        await recordPayment(api, shop, placed.orderId, { amount: 85_158 });
        await paymob.pay(api, paymobUrl);
        expect((await panel()).money).toMatchObject({ paid: 110_705, owedBack: 25_547 });
      });
    });

    describe("a lost notice (research R7)", () => {
      it("the return page asks Paymob itself after 20 seconds", async () => {
        await paymob.notice((await pay()).data.paymobUrl, "paid");
        expect(await state()).toBe("pending");
        await age(21);
        expect(await state()).toBe("paid");
      });

      it("Paymob unreachable: still pending", async () => {
        await pay();
        await age(21);
        await paymob.settings({ outage: true });
        expect(await state()).toBe("pending");
        await paymob.settings({ outage: false });
      });

      it("the job asks after 2 minutes, and records what was paid", async () => {
        await paymob.notice((await pay()).data.paymobUrl, "paid");
        await paymobInquiryJob(getContainer());
        expect((await page()).status).toBe("waiting");
        await age(121);
        await paymobInquiryJob(getContainer());
        expect((await page()).status).toBe("paid");
      });

      it("the job lets go of an attempt whose page closed unpaid; the link still works", async () => {
        await pay();
        await age(31 * 60);
        await paymob.settings({ outage: true });
        await paymobInquiryJob(getContainer());
        expect((await sessions()).map((s) => s.status)).toEqual(["pending"]);
        expect(warnings.some((w) => w.includes("paymob_inquiry_unavailable request"))).toBe(true);
        await paymob.settings({ outage: false });
        await paymobInquiryJob(getContainer());
        expect((await sessions()).map((s) => s.status)).toEqual(["canceled"]);
        expect(await state()).toBe("failed");
        expect((await page()).status).toBe("waiting");
      });

      it("a page closed unpaid that the job has not reached yet: failed, and a new one opens", async () => {
        const first = (await pay()).data.paymobUrl;
        await age(31 * 60);
        expect(await state()).toBe("failed");
        const second = (await pay()).data.paymobUrl;
        expect(second).not.toBe(first);
        // One page to pay on from here: pressed again, the same.
        expect((await pay()).data.paymobUrl).toBe(second);
        expect(await state()).toBe("pending");
        expect((await sessions()).map((s) => s.status).sort()).toEqual(["canceled", "pending"]);
      });

      it("a page closed after it was paid: Paymob is asked before a new one opens", async () => {
        await paymob.notice((await pay()).data.paymobUrl, "paid");
        await age(31 * 60);
        await paymob.settings({ outage: true });
        expect(await refusedWith(pay())).toMatchObject({
          status: 503,
          data: { code: "online_unavailable" },
        });
        expect((await sessions()).map((s) => s.status)).toEqual(["pending"]);
        await paymob.settings({ outage: false });
        expect(await refusedWith(pay())).toMatchObject({
          status: 409,
          data: { code: "ended", page: { status: "paid" } },
        });
        expect(await sessions()).toHaveLength(1);
      });

      it("declined, then paid on the same page: the page back from Paymob asks", async () => {
        const { paymobUrl } = (await pay()).data;
        await paymob.decline(api, paymobUrl);
        expect(await state()).toBe("failed");
        await paymob.notice(paymobUrl, "paid");
        expect(await state()).toBe("paid");
      });

      it("declined, then paid on the same page: the job asks", async () => {
        const { paymobUrl } = (await pay()).data;
        await paymob.decline(api, paymobUrl);
        await paymob.notice(paymobUrl, "paid");
        await age(121, "canceled");
        await paymobInquiryJob(getContainer());
        expect((await page()).status).toBe("paid");
      });
    });

    describe("cut off half way (the database or the server stopped)", () => {
      let errors: string[];
      beforeEach(() => {
        errors = [];
        const logger = getContainer().resolve(ContainerRegistrationKeys.LOGGER);
        jest.spyOn(logger, "error").mockImplementation((message: unknown) => {
          errors.push(String(message));
        });
      });

      const received = () => `We received your payment for order ${String(placed.number)}`;
      const paidOnce = async () => {
        expect((await panel()).money).toMatchObject({
          payments: [{ way: "online", amount: 25_547 }],
          request: { id: requestId, status: "paid" },
          paid: 25_547,
          stillToPay: 59_611,
        });
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({ entity: "order", fields: ["summary.*"], filters: { id: placed.orderId } });
        const [order] = JSON.parse(JSON.stringify(data)) as [{ summary: { paid_total: number } }];
        expect(order.summary.paid_total).toBe(25_547);
      };
      /** The customer pays, and the database refuses `table`'s rows while it is recorded. */
      const payCutOff = async (table: string, on: "INSERT" | "UPDATE") => {
        const { paymobUrl } = (await pay()).data;
        const notice = await paymob.notice(paymobUrl, "paid");
        await whileRefused(getContainer(), { table, on }, async () => {
          // Answered all the same, and logged: the job, or the customer's page, does the rest.
          expect((await paymob.send(api, notice)).status).toBe(200);
        });
        expect(errors).toEqual([
          expect.stringMatching(
            `^paymob_notice_failed transaction ${String(notice.transaction.id)}: .*refused it`,
          ),
        ]);
        expect((await requests().retrievePaymentRequest(requestId)).status).toBe("waiting");
        return notice;
      };

      it("before the order counts it: the job, and Paymob's notice again, do the rest once", async () => {
        const notice = await payCutOff("order_transaction", "INSERT");
        await paymobInquiryJob(getContainer());
        await paymob.send(api, notice);
        await paidOnce();
        await waitForEmail(customer, received());
        await new Promise((resolve) => setTimeout(resolve, 2_000));
        expect((await emailsTo(customer)).filter((e) => e.Subject === received())).toHaveLength(1);
      });

      it("before the payment is made: the job asks Paymob, and records it", async () => {
        await payCutOff("payment", "INSERT");
        await age(121);
        await paymobInquiryJob(getContainer());
        await paidOnce();
      });

      it("before the request is paid: the job does the rest, whoever else does at once", async () => {
        await payCutOff("payment_request", "UPDATE");
        await Promise.all([
          paymobInquiryJob(getContainer()),
          paymobInquiryJob(getContainer()),
          state(),
        ]);
        await paidOnce();
        await paymobInquiryJob(getContainer());
        await paidOnce();
      });

      it("before the request is paid: “Pay” finishes it, and opens no second page", async () => {
        await payCutOff("payment_request", "UPDATE");
        expect(await refusedWith(pay())).toMatchObject({
          status: 409,
          data: { code: "ended", page: { status: "paid" } },
        });
        await paidOnce();
      });

      it("asking Paymob for a page: that attempt is over, and the customer pays with a new one", async () => {
        const half = () =>
          getContainer().resolve(Modules.PAYMENT).createPaymentSession(collection, {
            provider_id: "pp_paymob_paymob",
            currency_code: "egp",
            amount: 25_547,
            data: {},
          });
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "payment_request",
            fields: ["payment_collection.id"],
            filters: { id: requestId },
          });
        const collection = (data as unknown as [{ payment_collection: { id: string } }])[0]
          .payment_collection.id;
        await half();
        expect(await state()).toBe("failed");
        await paymobInquiryJob(getContainer());
        expect((await sessions()).map((s) => s.status)).toEqual(["canceled"]);
        await half();
        await paymob.pay(api, (await pay()).data.paymobUrl);
        expect(await state()).toBe("paid");
        expect((await sessions()).map((s) => s.status).sort()).toEqual([
          "authorized",
          "canceled",
          "canceled",
        ]);
      });

      it("one payment that can't be recorded never keeps the others waiting", async () => {
        await paymob.notice((await pay()).data.paymobUrl, "paid");
        await age(121);
        const first = { link, id: requestId };
        placed = await placeLines(api, shop, [{ variantId }]);
        ({ link, id: requestId } = await ask(25_547));
        await paymob.notice((await pay()).data.paymobUrl, "paid");
        await age(121);
        await whileRefused(
          getContainer(),
          { table: "payment_request", on: "UPDATE", rows: `NEW.id = '${first.id}'` },
          () => paymobInquiryJob(getContainer()),
        );
        expect((await page()).status).toBe("paid");
        expect((await page(first.link)).status).toBe("waiting");
        expect(errors.filter((e) => e.startsWith("paymob_inquiry_failed"))).toEqual([
          expect.stringContaining(`request ${first.id}`),
        ]);
        await paymobInquiryJob(getContainer());
        expect((await page(first.link)).status).toBe("paid");
      });
    });

    describe("the link's end (T066)", () => {
      it("says so from its end; the job then ends the request and its collection", async () => {
        await paymentRequestsExpireJob(getContainer());
        expect((await requests().retrievePaymentRequest(requestId)).status).toBe("waiting");
        await runOut();
        expect((await page()).status).toBe("ended");
        expect(requestIn(await panel()).status).toBe("ended");
        expect((await orderPage(api, shop, placed)).payment.request).toBeNull();

        await paymentRequestsExpireJob(getContainer());
        expect((await requests().retrievePaymentRequest(requestId)).status).toBe("ended");
        const { data } = await getContainer()
          .resolve(ContainerRegistrationKeys.QUERY)
          .graph({
            entity: "payment_request",
            fields: ["payment_collection.status"],
            filters: { id: requestId },
          });
        expect(data).toMatchObject([{ payment_collection: { status: "canceled" } }]);
        // The team may ask again.
        expect((await panel()).money.can.request).toBe(true);
        expect((await page((await ask(25_547)).link)).status).toBe("waiting");
      });

      it("“Accept and cancel” ends a waiting request", async () => {
        await askToCancel(api, shop, placed);
        const { id } = (await waitingRequest(api, shop, placed.orderId)) as { id: string };
        await api.post(`/admin/cancel-requests/${id}/accept`, {}, shop.admin);
        expect((await requests().retrievePaymentRequest(requestId)).status).toBe("ended");
        expect((await page()).status).toBe("ended");
      });
    });
  },
});
