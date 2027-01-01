import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { askAboutAttempts } from "../../src/jobs/paymob-inquiry";
import { HOLD_MS, LATE_MS } from "../../src/lib/payment-hold";
import { copyPerson } from "../../src/lib/person/copy";
import { erasePerson, type PersonPlan, readPerson } from "../../src/lib/person/erase";
import { resendFailedEmails } from "../../src/lib/send-email";
import personScript from "../../src/scripts/person";
import { signInCustomer } from "../accounts";
import { bookOnSite, dayAhead, kept, teamDoes } from "../consultations";
import { type Db } from "../database";
import {
  addLine,
  addStocked,
  askReturn,
  checkBag,
  deliver,
  fillDetails,
  heldReservations,
  holdOf,
  type HttpClient,
  MONA,
  moveHoldEnd,
  openBag,
  openShop,
  orderPage,
  placeBag,
  placeOnline,
  quoteReturn,
  readyBag,
  type ReturnBody,
  setFees,
  type Shop,
  single,
  toldPanel,
  until,
} from "../helpers";
import { emailsTo, freshAddress } from "../mailpit";
import { usePaymob } from "../paymob";
import { useShopSite } from "../shop-site";
import { useGate } from "../smtp-gate";

// Feature 006 T058, US8, FR-035, data-model.md "Erasing a person", after the review of PR #59: what
// touches someone else too. Money still on its way, an email typed in another account or in someone's
// note, a relative with the same mobile, a visit to come, and a shop with many bags.
jest.setTimeout(400_000);

const paymob = usePaymob();
const gate = useGate(1041);
const NOURS = { first_name: "Nour Adel", phone: "+201112345678", address_1: "Palm Street" };

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const db = dbConnection as unknown as Db;
    useShopSite(["/en/products/aswan-armchair"]);
    let shop: Shop;
    let monas: string;
    let nours: string;
    let armchair: { productId: string; variantId: string };

    const plan = async (email = monas) => (await readPerson(getContainer(), email)) as PersonPlan;
    /** Once no email comes any more, sent or failed: one more would change what was shown. */
    const settled = () =>
      until(
        async () => {
          const count = async () => (await first("select count(*)::int as n from notification")).n;
          const before = await count();
          await new Promise((resolve) => setTimeout(resolve, 700));
          return before === (await count());
        },
        (so) => so,
      );
    const erase = async (byMobileToo = false) => {
      await settled();
      return erasePerson(getContainer(), monas, (await plan()).fingerprint, byMobileToo);
    };
    const paying = [{ why: "paying", which: [] }];

    const placeIn = async (cartId: string, details: Parameters<typeof fillDetails>[3]) => {
      await addLine(api, shop, cartId, armchair.variantId);
      await fillDetails(api, shop, cartId, details);
      const { total } = await checkBag(api, shop, cartId);
      const order = (await placeBag(api, shop, cartId, total, "en")).data;
      await deliver(api, shop, order.orderId);
      await toldPanel(api, shop, order.orderId);
      return order;
    };
    const delivered = async (details: Parameters<typeof fillDetails>[3] = { email: monas }) =>
      placeIn(await openBag(api, shop), details);
    const first = async (sql: string, values: unknown[] = []) =>
      single((await db.raw(sql, values)).rows);

    beforeEach(async () => {
      gate.open = true;
      await paymob.settings({ outage: false });
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      monas = freshAddress("mona");
      nours = freshAddress("nour");
      await setFees(api, shop, { "eg-alx": 1_500 });
      armchair = await addStocked(api, shop, "Aswan armchair", { stock: 20, backorder: false });
    });

    describe("while money may still come", () => {
      const startPaying = async () => {
        const { cartId, bag } = await readyBag(api, shop, armchair.variantId, { email: monas });
        const { paymobUrl } = (await placeOnline(api, shop, cartId, bag.total)).data;
        return { cartId, paymobUrl };
      };
      /** As if this long had passed since Paymob's page closed. */
      const closedFor = (cartId: string, ms: number) =>
        moveHoldEnd(getContainer(), cartId, () => new Date(Date.now() - ms));

      it("waits until the bag was given back, then until the last time Paymob is asked", async () => {
        const { cartId } = await startPaying();
        expect((await plan()).notYet).toEqual(paying);

        // Its page has closed, and the shop has not looked at it yet.
        await closedFor(cartId, 60_000);
        expect(await erase()).toEqual({ notYet: paying });
        expect(await heldReservations(getContainer(), cartId)).toHaveLength(1);

        await askAboutAttempts(getContainer());
        expect(await heldReservations(getContainer(), cartId)).toEqual([]);
        expect(await erase()).toEqual({ notYet: paying });
        const over = new Date(Date.now() - LATE_MS).toISOString();
        await db.raw("update payment_session set data = data || ?::jsonb", [
          JSON.stringify({ expires_at: over }),
        ]);
        expect(await erase()).toMatchObject({ erased: { notYet: [] } });
      });

      it("waits after a card was declined, as Paymob's page lets them try again", async () => {
        const { cartId, paymobUrl } = await startPaying();
        await paymob.decline(api, paymobUrl);
        expect(await holdOf(getContainer(), cartId)).toBeFalsy();

        expect(await erase()).toEqual({ notYet: paying });
        await paymob.pay(api, paymobUrl);
        expect((await plan()).notYet).toMatchObject([{ why: "on_its_way" }]);
      });

      it("sees what happened after all was looked at: a payment started, a visit booked", async () => {
        const { cartId } = await readyBag(api, shop, armchair.variantId, { email: monas });
        /** Erases while the bag is held, as paying holds it while it starts, and this happens. */
        const eraseDuring = async (happens: () => Promise<unknown>) => {
          await settled();
          const { fingerprint } = await plan();
          let answer: ReturnType<typeof erasePerson> | undefined;
          await getContainer()
            .resolve(Modules.LOCKING)
            .execute(cartId, async () => {
              answer = erasePerson(getContainer(), monas, fingerprint);
              await new Promise((resolve) => setTimeout(resolve, 2_000));
              await happens();
            });
          return answer;
        };
        const hold = (payment_hold: unknown) =>
          getContainer().resolve(Modules.CART).updateCarts(cartId, { metadata: { payment_hold } });

        const until = new Date(Date.now() + HOLD_MS).toISOString();
        expect(await eraseDuring(() => hold({ until }))).toEqual({ notYet: paying });
        await hold("");
        expect(await eraseDuring(() => bookOnSite(api, shop, { email: monas }))).toBeNull();
      });

      it("gives back what was paid all the same, long after", async () => {
        const { paymobUrl } = await startPaying();
        const late = await paymob.notice(paymobUrl, "paid");
        const declined = await paymob.notice(paymobUrl, "declined");
        await paymob.decline(api, paymobUrl);
        await db.raw("update payment_session set data = data || ?::jsonb", [
          JSON.stringify({ expires_at: new Date(Date.now() - LATE_MS).toISOString() }),
        ]);
        expect(await erase()).toMatchObject({ erased: { notYet: [] } });

        await paymob.send(api, declined);
        expect(await paymob.refunds()).toEqual([]);
        // Paymob may send its notice more than once.
        for (const notice of [late, late]) await paymob.send(api, notice);
        expect(await paymob.refunds()).toEqual([
          {
            transaction_id: late.transaction.id,
            amount_cents: 6_950_000,
            result: "succeeded",
          },
        ]);
      });
    });

    describe("someone else's", () => {
      it("account keeps its orders and bags with this email typed on them, under its own", async () => {
        await delivered();
        const nour = await signInCustomer(api, shop, nours);
        const bagOf = async () =>
          (
            await api.post<{ cart: { id: string } }>(
              "/store/carts",
              { region_id: shop.regionId },
              nour.store(),
            )
          ).data.cart.id;
        const order = await placeIn(await bagOf(), { email: monas, shipping_address: NOURS });
        const open = await bagOf();
        await addLine(api, shop, open, armchair.variantId);
        await fillDetails(api, shop, open, { email: monas, shipping_address: NOURS });

        const copy = await copyPerson(getContainer(), monas);
        expect(copy).toMatchObject({
          openBags: [],
          emailOnOrdersOfOthers: [{ order: order.number }],
        });
        expect(copy?.orders).toHaveLength(1);
        expect(JSON.stringify(copy)).not.toMatch(/Nour|Palm Street/);
        expect(await plan()).toMatchObject({ emailOn: [order.number] });
        const said: string[] = [];
        const write = jest.spyOn(process.stdout, "write").mockImplementation((text) => {
          said.push(String(text));
          return true;
        });
        process.env.PERSON_EMAIL = monas;
        await personScript({ container: getContainer(), args: ["erase"] });
        delete process.env.PERSON_EMAIL;
        write.mockRestore();
        expect(said.join("")).toContain(
          `with this email, and stay theirs, with the account's own email: ${String(order.number)}.\n`,
        );

        expect(await erase()).toHaveProperty("erased");
        expect(await orderPage(api, shop, order)).toMatchObject({
          contact: { name: "Nour Adel", email: nours },
          address: { street: "Palm Street" },
        });
        expect(await first("select email, deleted_at from cart where id = ?", [open])).toEqual({
          email: nours,
          deleted_at: null,
        });
      });

      it("order can have had this email for a while, and is not told of the one before", async () => {
        const order = await delivered({ email: nours, shipping_address: NOURS });
        for (const email of [monas, nours]) {
          await api.post(`/admin/orders/${order.orderId}`, { email }, shop.admin);
        }
        await delivered();

        expect(await copyPerson(getContainer(), nours)).toMatchObject({
          changedOnOrders: [{ what: "email", before: nours }],
        });
        expect(await erase()).toHaveProperty("erased");
        const { rows } = await db.raw(
          "select details from order_change_action where details->>'type' = 'email' order by created_at",
        );
        expect(rows).toEqual([
          { details: { type: "email", old: nours, new: "[erased]" } },
          { details: { type: "email", old: "[erased]", new: nours } },
        ]);
      });

      it("account was offered an order of theirs", async () => {
        const order = await delivered();
        const { customerId } = await signInCustomer(api, shop, nours);
        await api.post(
          `/admin/orders/${order.orderId}/transfer`,
          { customer_id: customerId },
          shop.admin,
        );

        expect(await erase()).toHaveProperty("erased");
        expect(
          await first("select details from order_change_action where action = 'TRANSFER_CUSTOMER'"),
        ).toEqual({ details: {} });
      });

      it("notes lose this email, and nothing else", async () => {
        const sister = `Like my sister's.\nAsk ${monas.toUpperCase()}, not ${nours}`;
        const erased = `Like my sister's.\nAsk [erased], not ${nours}`;
        await bookOnSite(api, shop, { ...{ name: "Nour", mobile: NOURS.phone }, note: sister });
        const landmark = `Her door\n${monas}`;
        const order = await delivered({
          email: nours,
          shipping_address: { ...NOURS, metadata: { ...MONA.shipping_address.metadata, landmark } },
        });
        const [line] = (await orderPage(api, shop, order)).lines;
        const body: ReturnBody = {
          items: [{ lineId: line?.id as string, quantity: 1, reason: "changed_mind" }],
          backBy: "showroom",
          explanation: sister,
        };
        await quoteReturn(api, shop, order, body);
        await askReturn(api, shop, order, body);
        await delivered();

        const shown = await plan();
        // The booking, the address of the order and its bag's, the delivery's, and the return.
        expect(shown.goes).toContainEqual({
          what: "notes with their email in them, which is taken out",
          count: expect.any(Number),
        });
        expect(await erase()).toHaveProperty("erased");
        expect(await first("select note from consultation")).toEqual({ note: erased });
        expect(await first("select explanation from return_request")).toEqual({
          explanation: erased,
        });
        expect(await orderPage(api, shop, order)).toMatchObject({
          contact: { email: nours },
          address: { landmark: "Her door\n[erased]" },
        });
      });
    });

    describe("consultations", () => {
      it("with the same mobile and no email stay, unless they are said to be theirs", async () => {
        await delivered();
        await bookOnSite(api, shop, { name: "Karim, her brother" });

        expect(await plan()).toMatchObject({ byMobile: [{ name: "Karim, her brother" }] });
        expect(await erase()).toHaveProperty("erased");
        expect(await kept(getContainer())).toMatchObject([{ name: "Karim, her brother" }]);
      });

      it("confirmed and still to come are cancelled first", async () => {
        const book = async (changes: Record<string, unknown>) =>
          (await bookOnSite(api, shop, changes)).data.id;
        const hers = await book({ email: monas });
        const byMobile = await book({ day: dayAhead(3) });
        for (const id of [hers, byMobile]) await teamDoes(api, shop, id, "/confirm");

        const still = [{ why: "visit", which: [dayAhead(2)] }];
        expect((await plan()).notYet).toEqual(still);
        expect(await erase()).toEqual({ notYet: still });
        await teamDoes(api, shop, hers, "/cancel");
        expect(await erase(true)).toEqual({ notYet: [{ why: "visit", which: [dayAhead(3)] }] });
        expect(await erase()).toHaveProperty("erased");
      });

      it("erased since don't keep the other emails that failed from going again", async () => {
        const team = freshAddress("team");
        await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
        gate.open = false;
        await bookOnSite(api, shop, { email: monas });
        const failed = async () =>
          (await db.raw("select template from notification where status = 'failure'")).rows.length;
        await until(failed, (count) => count === 2);
        await bookOnSite(api, shop, { name: "Nour", mobile: NOURS.phone, email: nours });
        await until(failed, (count) => count === 4);

        expect(await erase()).toHaveProperty("erased");
        gate.open = true;
        expect(await resendFailedEmails(getContainer())).toBe(2);
        expect(await emailsTo(nours)).toHaveLength(1);
        expect(await emailsTo(monas)).toEqual([]);
      });
    });

    it("takes seconds in a shop with 20,000 bags and their changed addresses", async () => {
      const order = await delivered();
      // Each bag with its address, and the one before it, left on nothing.
      await db.raw(`insert into cart_address (id, first_name, phone)
        select 'caddr_many_' || n, 'Someone', '+201000000000' from generate_series(1, 40000) n`);
      await db.raw(`insert into cart (id, currency_code, shipping_address_id)
        select 'cart_many_' || n, 'egp', 'caddr_many_' || n from generate_series(1, 20000) n`);
      await db.raw(`insert into order_address (id, first_name, phone)
        select 'ordaddr_many_' || n, 'Someone', '+201000000000' from generate_series(1, 40000) n`);
      await db.raw(`insert into "order" (id, currency_code, shipping_address_id, status)
        select 'order_many_' || n, 'egp', 'ordaddr_many_' || n, 'completed' from generate_series(1, 20000) n`);

      await settled();
      const { fingerprint } = await plan();
      const start = Date.now();
      expect(await erasePerson(getContainer(), monas, fingerprint)).toHaveProperty("erased");
      expect(Date.now() - start).toBeLessThan(15_000);

      const left = `select count(*)::int as named from cart_address where first_name = 'Someone'
        union all select count(*)::int from order_address where first_name = 'Someone'`;
      expect((await db.raw(left)).rows).toEqual([{ named: 20_000 }, { named: 20_000 }]);
      expect(await plan()).toBeNull();
      expect((await orderPage(api, shop, order).catch(() => "closed")) as string).toBe("closed");
    });
  },
});
