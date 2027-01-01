import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { copyPerson } from "../../src/lib/person/copy";
import { erasePerson, type PersonPlan, readPerson } from "../../src/lib/person/erase";
import personScript from "../../src/scripts/person";
import { hire, signInCustomer } from "../accounts";
import { bookOnSite, dayAhead, kept } from "../consultations";
import { type Db, everything } from "../database";
import {
  addLine,
  whileRefused,
  ruleIds,
  addSized,
  addOffer,
  addStocked,
  askReturn,
  askToCancel,
  cancelPaid,
  changeReturn,
  checkBag,
  defined,
  deliver,
  fillDetails,
  type HttpClient,
  MONA,
  openBag,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PanelAnswer,
  payPath,
  placeBag,
  type PlacedAnswer,
  placeOnline,
  placePaidOnline,
  planDelivery,
  quoteReturn,
  readyBag,
  requestIn,
  requestPayment,
  type ReturnBody,
  seenToSettle,
  setFees,
  type Shop,
  single,
  someAddress,
  statusOf,
  toldPanel,
  until,
  waitingRequest,
} from "../helpers";
import { freshAddress } from "../mailpit";
import { usePaymob } from "../paymob";
import { useShopSite } from "../shop-site";

// Feature 006 T058, US8, FR-034, FR-035, SC-011, data-model.md "Erasing a person",
// contracts/commands.md "person.sh": a copy of everything the shop keeps about a person, and
// forgetting them, which leaves the shop's figures as they were.
jest.setTimeout(400_000);

const paymob = usePaymob();
const HOME = MONA.shipping_address;
const MOBILE = HOME.phone;
/** Someone else, with the same mobile. */
const NOURS = {
  ...{ ...HOME, first_name: "Nour Adel", address_1: "Palm Street", city: "Miami" },
  metadata: { ...HOME.metadata, landmark: "Beside the pharmacy" },
};
/** What Mona typed, and what the team wrote about her: each only hers. */
const HERS = {
  name: HOME.first_name,
  street: HOME.address_1,
  oldStreet: "Abu Qir Street",
  landmark: HOME.metadata.landmark,
  cancelReason: "We are moving house in spring",
  explanation: "The seat is too deep for my mother",
  answer: "Sorry to hear about her mother",
  visitNote: "Ring twice, the baby sleeps",
  courierNote: "Her brother Karim opens the door",
  courier: "Hany the driver",
  review: "My mother reads in it every evening.",
  reviewer: "Mona from Smouha",
};

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const db = dbConnection as unknown as Db;
    useShopSite(["/en/products/aswan-armchair"]);
    let shop: Shop;
    /** Mona's, its own in each test, as an address gets 5 sign-in links an hour. */
    let monas: string;
    /** Someone else's, which ends with hers. */
    let nour: { email: string; shipping_address: typeof NOURS };
    let armchair: { productId: string; variantId: string };

    const place = async (details: Parameters<typeof fillDetails>[3] = {}) => {
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, armchair.variantId);
      await fillDetails(api, shop, cartId, { email: monas, ...details });
      const { total } = await checkBag(api, shop, cartId);
      return (await placeBag(api, shop, cartId, total, "en")).data;
    };
    /** Delivered, with each of its emails sent. */
    const delivered = async (details?: Parameters<typeof fillDetails>[3]) => {
      const order = await place(details);
      await deliver(api, shop, order.orderId);
      await toldPanel(api, shop, order.orderId);
      return order;
    };
    const askBack = async (order: PlacedAnswer, explanation: string) => {
      const [line] = (await orderPage(api, shop, order)).lines;
      const body: ReturnBody = {
        items: [{ lineId: line?.id as string, quantity: 1, reason: "changed_mind" }],
        backBy: "showroom",
        explanation,
      };
      const { offered } = await quoteReturn(api, shop, order, body);
      await askReturn(api, shop, order, body);
      const { rows } = await db.raw("select id from return_request order by created_at desc");
      return { id: rows[0]?.id as string, lineId: line?.id as string, offered };
    };
    const describePiece = (description: string) =>
      api.post(`/admin/products/${armchair.productId}`, { description }, shop.admin);
    const newsletter = (email: string) =>
      api.post(
        "/store/newsletter",
        { email, locale: "en" },
        {
          headers: {
            ...(shop.store().headers as Record<string, string>),
            "x-forwarded-for": someAddress(),
          },
        },
      );
    const plan = () => readPerson(getContainer(), monas);
    const erase = async (byMobileToo = false) =>
      erasePerson(getContainer(), monas, ((await plan()) as PersonPlan).fingerprint, byMobileToo);
    const notYet = async () => ((await plan()) as PersonPlan).notYet;
    const countIn = (list: PersonPlan["goes"]) =>
      Object.fromEntries(list.map(({ what, count }) => [what, count]));
    /** Once every email asked for went: the worker sends them a moment later. */
    const quiet = () =>
      until(
        async () => {
          const { rows } = await db.raw(
            "select count(*)::int as n, count(*) filter (where status <> 'success')::int as open from notification",
          );
          await new Promise((resolve) => setTimeout(resolve, 700));
          const { rows: later } = await db.raw("select count(*)::int as n from notification");
          const [was, is] = [single(rows), single(later)];
          return was.open === 0 && was.n === is.n;
        },
        (so) => so,
      );

    beforeEach(async () => {
      await paymob.settings({ outage: false });
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      monas = freshAddress("mona");
      nour = { email: `not${monas}`, shipping_address: NOURS };
      await setFees(api, shop, { "eg-alx": 1_500 });
      armchair = await addStocked(api, shop, "Aswan armchair", { stock: 20, backorder: false });
    });

    describe("someone with something in every part of the shop", () => {
      let back: PlacedAnswer;
      let online: PlacedAnswer;
      let nours: PlacedAnswer;
      let payLink: string;
      let before: Map<string, string[]>;

      beforeEach(async () => {
        nours = await delivered(nour);
        await bookOnSite(api, shop, { name: "Nour Adel", email: nour.email });
        await newsletter(nour.email);
        await quiet();
        before = await everything(db);

        const me = await signInCustomer(api, shop, monas);
        await api.post("/store/customers/me/addresses", HOME, me.store());
        await api.post(
          "/store/customers/me/wishlist",
          { product_id: armchair.productId },
          me.store(),
        );

        // Cash: asked to cancel, moved to another street, planned, delivered, reviewed, returned.
        back = await place({ shipping_address: { ...HOME, address_1: HERS.oldStreet } });
        await askToCancel(api, shop, back, { reason: HERS.cancelReason });
        const request = defined(await waitingRequest(api, shop, back.orderId), "the request");
        await api.post(`/admin/cancel-requests/${request.id}/decline`, {}, shop.admin);
        await api.post(
          `/admin/orders/${back.orderId}`,
          { shipping_address: { address_1: HERS.street } },
          shop.admin,
        );
        payLink = requestIn((await requestPayment(api, shop, back.orderId, 5_000)).data).link;
        await planDelivery(api, shop.admin, back.orderId, {
          ...{ day: dayAhead(2), carrier: "courier", note: HERS.courierNote },
          ...{ courierName: HERS.courier, courierLink: "https://courier.example/t/mona-1" },
        });
        await deliver(api, shop, back.orderId);
        await api.post(
          `/store/order-pages/${back.orderId}/${back.pageKey}/reviews`,
          {
            ...{ product_id: armchair.productId, display_name: HERS.reviewer },
            ...{ body: HERS.review, locale: "en" },
          },
          shop.store(),
        );
        const first = await askBack(back, HERS.explanation);
        await changeReturn(api, shop.admin, first.id, "decline", { answer: HERS.answer });
        const asked = await askBack(back, HERS.explanation);
        await changeReturn(api, shop.admin, asked.id, "accept");
        await changeReturn(api, shop.admin, asked.id, "receive", {
          items: [{ lineId: asked.lineId, condition: "good", sellAgain: true }],
        });
        await changeReturn(api, shop.admin, asked.id, "settle", {
          amount: asked.offered,
          seen: await seenToSettle(api, shop, back.orderId),
        });
        const [refund] = (await orderPanel(api, shop, back.orderId)).money.refunds;
        await api.post(
          `/admin/orders/${back.orderId}/refunds/${refund?.id as string}/sent`,
          {},
          shop.admin,
        );

        // Online by card, cancelled, and sent back by Paymob.
        online = await placePaidOnline(api, shop, paymob, [{ variantId: armchair.variantId }], {
          email: monas,
        });
        await cancelPaid(api, shop, online.orderId);

        await readyBag(api, shop, armchair.variantId, { email: monas });
        await bookOnSite(api, shop, { email: monas, note: HERS.visitNote });
        // Without an email, by her mobile alone.
        await bookOnSite(api, shop, { place: "showroom", day: dayAhead(3) });
        await newsletter(monas);
        await quiet();
      });

      it("gives one copy with all of it, and nothing of anyone else", async () => {
        const copy = await copyPerson(getContainer(), monas);

        expect(copy).toMatchObject({
          email: monas,
          copied: egyptDay(new Date()),
          accounts: expect.arrayContaining([
            expect.objectContaining({
              email: monas,
              signsIn: true,
              addresses: [
                expect.objectContaining({
                  name: HERS.name,
                  mobile: MOBILE,
                  street: HERS.street,
                  more: HOME.metadata,
                }),
              ],
            }),
          ]),
          wishlist: [{ piece: "Aswan armchair" }],
          openBags: [
            {
              email: monas,
              address: { street: HERS.street },
              pieces: [{ piece: "Aswan armchair", choice: "220 cm", quantity: 1 }],
            },
          ],
          consultations: [
            { place: "home", email: monas, note: HERS.visitNote, foundByMobileOnly: false },
            { place: "showroom", email: null, mobile: MOBILE, foundByMobileOnly: true },
          ],
          newsletter: [{ email: monas, language: "en", unsubscribed: null }],
          reviews: [{ piece: "Aswan armchair", name: HERS.reviewer, words: HERS.review }],
          changedOnOrders: [
            {
              order: back.number,
              what: "shipping_address",
              before: { address_1: HERS.oldStreet },
            },
          ],
          emailOnOrdersOfOthers: [],
          team: [],
          orders: [
            {
              number: back.number,
              status: "delivered",
              name: HERS.name,
              mobile: MOBILE,
              email: monas,
              address: { street: HERS.street, landmark: HERS.landmark },
              pieces: [{ piece: "Aswan armchair", quantity: 1, price: 68_000, total: 68_000 }],
              deliveryFee: 1_500,
              total: 69_500,
              payments: [{ way: "cash_on_delivery", card: null, amount: 69_500 }],
              paymentsAskedFor: [{ amount: 5_000 }],
              delivery: { day: dayAhead(2), note: HERS.courierNote, courier: HERS.courier },
              cancelRequests: [{ reason: HERS.cancelReason, status: "declined" }],
              returns: [
                {
                  status: "declined",
                  pieces: [{ piece: "Aswan armchair", quantity: 1, reason: "changed_mind" }],
                  explanation: HERS.explanation,
                  answer: HERS.answer,
                },
                { status: "refunded", explanation: HERS.explanation, answer: null },
              ],
            },
            {
              number: online.number,
              status: "cancelled",
              payments: [{ way: "card", card: expect.stringMatching(/^\d{4}$/), amount: 69_500 }],
              refunds: [{ way: "paymob", amount: 69_500 }],
            },
          ],
        });
        const text = JSON.stringify(copy);
        for (const words of Object.values(HERS)) expect(text).toContain(words);
        expect((copy?.emailsSent as { email: string }[]).map(({ email }) => email)).toEqual(
          expect.arrayContaining(["sign-in-link", "order-placed", "order-delivered", "welcome"]),
        );
        expect(text).not.toMatch(/nour|notmona|Palm Street|Miami|pharmacy/i);
      });

      it("forgets them: no name, email, mobile or word of theirs is in any table", async () => {
        const container = getContainer();
        const today = egyptDay(new Date());
        const report = async () =>
          (await api.get(`/admin/reports?from=${today}&to=${today}`, shop.admin)).data;
        const figures = await report();
        const shown = (await plan()) as PersonPlan;
        expect(shown).toMatchObject({
          notYet: [],
          orders: [back.number, online.number],
          byMobile: [{ day: dayAhead(3), name: HERS.name }],
          emailOn: [],
          sameMobile: [nours.number],
        });
        expect(countIn(shown.goes)).toMatchObject({
          ...{ accounts: 1, "saved addresses": 1, "wishlist pieces": 1, "open bags": 1 },
          ...{ consultations: 1, "newsletter sign-ups": 1 },
        });
        expect(countIn(shown.stays)).toEqual({ orders: 2, returns: 2, reviews: 1 });

        expect(await erasePerson(container, monas, shown.fingerprint, true)).toEqual({
          erased: shown,
        });

        const after = await everything(db);
        // A review keeps its words, and loses who wrote it (data-model.md).
        const { review, ...gone } = HERS;
        const words = [...Object.values(gone), "courier.example"];
        for (const [table, rows] of after) {
          const text = rows.join("\n");
          expect([table, text.replaceAll(nour.email, "").includes(monas)]).toEqual([table, false]);
          expect([table, words.filter((word) => text.includes(word))]).toEqual([table, []]);
          // The mobile is still Nour's.
          const withMobile = rows.filter((row) => /10 ?1234 ?5678/.test(row));
          expect([table, before.get(table)]).toEqual([table, expect.arrayContaining(withMobile)]);
        }
        // Paymob's own number of the payment stays; the key to its page and the card's digits go.
        const { rows: paid } = await db.raw(
          `select data, null as context from payment where provider_id = 'pp_paymob_paymob'
           union all select data, context from payment_session where provider_id = 'pp_paymob_paymob'`,
        );
        expect(paid).toHaveLength(2);
        for (const { data, context } of paid) {
          expect(data).toMatchObject({
            ...{ client_secret: "erased", card_last4: "", transaction_id: expect.any(Number) },
          });
          expect(context ?? {}).toEqual({});
        }
        expect(await report()).toEqual(figures);
        expect(await plan()).toBeNull();
        expect(await copyPerson(container, monas)).toBeNull();

        // Their order's page and the payment's link open no more; the shop still has the orders.
        expect(await statusOf(orderPageOf(back))).toBe(404);
        expect(await statusOf(api.get(payPath(payLink), shop.store()))).toBe(404);
        expect(await orderPanel(api, shop, back.orderId)).toMatchObject({
          name: "Erased customer",
          mobile: "",
          address: { governorateName: "Alexandria", city: "", street: "", landmark: null },
          money: { paid: 69_500, stillToPay: 0 },
        });
        expect(await statusOf(api.get(`/admin/orders/${back.orderId}`, shop.admin))).toBe(200);
        const { data: reviews } = await api.get<{ reviews: object[] }>(
          "/admin/reviews",
          shop.admin,
        );
        expect(reviews.reviews).toMatchObject([{ display_name: "A customer", body: review }]);
      });

      it("leaves everyone else as they were", async () => {
        await erase(true);

        expect(await orderPage(api, shop, nours)).toMatchObject({
          contact: { name: "Nour Adel", email: nour.email, mobile: MOBILE },
        });
        expect(await kept(getContainer())).toMatchObject([{ email: nour.email }]);
        expect(await copyPerson(getContainer(), nour.email)).toMatchObject({
          newsletter: [{ email: nour.email }],
          orders: [{ number: nours.number }],
        });
      });

      it("they can come back as someone new", async () => {
        await erase(true);

        const again = await signInCustomer(api, shop, monas);
        const { data } = await api.get<unknown[]>("/store/customers/me/wishlist", again.store());
        expect(data).toEqual([]);
        expect(await plan()).toMatchObject({
          goes: [
            { what: "accounts", count: 1 },
            { what: "emails kept after sending", count: 1 },
          ],
          stays: [],
        });
      });
    });

    const orderPageOf = ({ orderId, pageKey }: PlacedAnswer) =>
      api.get(`/store/order-pages/${orderId}/${pageKey}`, shop.store());

    it("the team can still take a piece back on their order, and nobody is emailed", async () => {
      const order = await delivered();
      const [line] = (await orderPage(api, shop, order)).lines;
      const item = { lineId: line?.id as string, quantity: 1 };
      await quiet();
      await erase();

      await api.post(
        `/admin/orders/${order.orderId}/returns`,
        { items: [{ ...item, reason: "faulty" }], backBy: "showroom" },
        shop.admin,
      );
      const { rows } = await db.raw("select id from return_request");
      const returnId = single(rows).id as string;
      await changeReturn(api, shop.admin, returnId, "receive", {
        items: [{ lineId: item.lineId, condition: "good", sellAgain: true }],
      });
      const { data } = await changeReturn(api, shop.admin, returnId, "settle", {
        amount: 69_500,
        seen: await seenToSettle(api, shop, order.orderId),
      });
      const { data: sent } = await api.post<PanelAnswer>(
        `/admin/orders/${order.orderId}/refunds/${single(data.money.refunds).id}/sent`,
        {},
        shop.admin,
      );
      expect(sent.money).toMatchObject({ refunded: 69_500, owedBack: 0 });
      await quiet();
      const told = await db.raw('select "to" from notification where "to" <> ?', [
        OWNER_ENV.ADMIN_EMAIL,
      ]);
      expect(told.rows).toEqual([]);
    });

    describe("an email the team corrected", () => {
      it("is forgotten on an order that is someone else's by now", async () => {
        const order = await delivered();
        await api.post(`/admin/orders/${order.orderId}`, { email: nour.email }, shop.admin);
        await quiet();

        expect(await erase()).toMatchObject({ erased: { stays: [] } });

        const { rows } = await db.raw(
          "select details from order_change_action where details->>'type' = 'email'",
        );
        expect(rows).toEqual([{ details: { type: "email", old: "[erased]", new: nour.email } }]);
        expect(await orderPage(api, shop, order)).toMatchObject({
          contact: { name: HOME.first_name, email: nour.email },
        });
      });
    });

    describe("nobody is erased", () => {
      const unchanged = async (work: () => Promise<unknown>) => {
        const was = await everything(db);
        const answer = await work();
        expect(await everything(db)).toEqual(was);
        return answer;
      };

      it("who has an order on its way, a return not settled, or money to come back or to pay", async () => {
        const onItsWay = await place();
        const returning = await delivered();
        await askBack(returning, "It is too deep");
        const owed = await placePaidOnline(api, shop, paymob, [{ variantId: armchair.variantId }], {
          email: monas,
        });
        await paymob.settings({ outage: true });
        await cancelPaid(api, shop, owed.orderId);
        await paymob.settings({ outage: false });
        const unpaid = await delivered();
        const [cash] = (await orderPanel(api, shop, unpaid.orderId)).money.payments;
        await api.delete(
          `/admin/orders/${unpaid.orderId}/payments/${cash?.id as string}`,
          shop.admin,
        );
        await quiet();

        const reasons = [
          { why: "on_its_way", which: [onItsWay.number] },
          { why: "return", which: [returning.number] },
          { why: "refund", which: [owed.number] },
          { why: "to_pay", which: [unpaid.number] },
        ];
        expect(await notYet()).toEqual(reasons);
        expect(await unchanged(erase)).toEqual({ notYet: reasons });
      });

      it("who is paying for a bag just now", async () => {
        const { cartId, bag } = await readyBag(api, shop, armchair.variantId, { email: monas });
        await placeOnline(api, shop, cartId, bag.total);

        expect(await notYet()).toEqual([{ why: "paying", which: [] }]);
      });

      it("who is of the team, though they can have their copy", async () => {
        const { email } = await hire(api, shop, "workshop");

        expect(await readPerson(getContainer(), email)).toMatchObject({
          notYet: [{ why: "team", which: [] }],
        });
        expect(await copyPerson(getContainer(), email)).toMatchObject({
          team: [{ role: "workshop" }],
        });
      });

      it("when something of theirs changed since it was shown", async () => {
        await newsletter(monas);
        const shown = (await plan()) as PersonPlan;
        await bookOnSite(api, shop, { email: monas });
        await quiet();

        expect(
          await unchanged(() => erasePerson(getContainer(), monas, shown.fingerprint)),
        ).toBeNull();
      });

      it("while their email would stay in the shop's own words", async () => {
        await delivered();
        await describePiece(`Made with Mona.\n${monas.toUpperCase()}`);
        await quiet();

        expect(await unchanged(erase)).toEqual({ stillIn: ["product"] });
      });

      it("whom the shop doesn't know", async () => {
        expect(await plan()).toBeNull();
        expect(await erasePerson(getContainer(), monas, "")).toBeNull();
      });

      it("by less than a whole email, which would be found in everyone's words", async () => {
        await delivered();
        for (const part of ["", "@", "example.com", "mona"]) {
          expect(await readPerson(getContainer(), part)).toBeNull();
          expect(await copyPerson(getContainer(), part)).toBeNull();
        }
      });

      it("when it fails half-way", async () => {
        await delivered();
        await bookOnSite(api, shop, { ...{ name: "Nour", mobile: "+201112345678" }, note: monas });
        await quiet();

        // Its last step, which takes the email out of someone's note.
        await unchanged(() =>
          whileRefused(getContainer(), { table: "consultation", on: "UPDATE" }, async () => {
            await expect(erase()).rejects.toThrow("The database refused it");
          }),
        );
      });
    });

    it("copies an order with a custom size, free delivery and no delivery planned", async () => {
      const siwa = await addSized(api, shop, "Siwa sofa", [
        {
          options: { Size: "220 cm" },
          sides: { length: 220, width: 95, height: 80 },
          price: 68_000,
        },
      ]);
      const { Sofa: rule_id } = await ruleIds(api, shop);
      await api.post(`/admin/products/${siwa.id}/custom-size-rule`, { rule_id }, shop.admin);
      await addOffer(api, shop, { name: "Alexandria delivers free", governorates: ["eg-alx"] });
      const cartId = await openBag(api, shop);
      await addLine(api, shop, cartId, siwa.variants["220 cm"] as string, {
        custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
      });
      await fillDetails(api, shop, cartId, { email: monas });
      await placeBag(api, shop, cartId, 83_658, "en");
      // As an order from before the back office had stages.
      await db.raw("delete from order_order_order_progress_order_progress");

      expect(await copyPerson(getContainer(), monas)).toMatchObject({
        orders: [
          {
            pieces: [
              { piece: "Siwa sofa", customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 } },
            ],
            deliveryFee: 0,
            total: 83_658,
            delivery: null,
          },
        ],
      });
    });

    describe("the command", () => {
      const run = async (...args: string[]) => {
        const said: string[] = [];
        const write = jest.spyOn(process.stdout, "write").mockImplementation((text) => {
          said.push(String(text));
          return true;
        });
        process.exitCode = undefined;
        // As it was typed, which is not always as it is kept.
        process.env.PERSON_EMAIL = ` ${monas.toUpperCase()} `;
        await personScript({ container: getContainer(), args });
        delete process.env.PERSON_EMAIL;
        write.mockRestore();
        const code = process.exitCode as number | undefined;
        process.exitCode = undefined;
        return { said: said.join(""), code };
      };
      const codeIn = (said: string) => /^Code: (\w+)$/m.exec(said)?.[1] as string;

      it("prints the copy as it is to be saved", async () => {
        await newsletter(monas);

        const { said, code } = await run("copy");
        expect(code).toBeUndefined();
        expect(JSON.parse(said)).toMatchObject({ email: monas, newsletter: [{ email: monas }] });
      });

      it("knows nobody when no email came", async () => {
        const write = jest.spyOn(process.stdout, "write").mockImplementation(() => true);
        delete process.env.PERSON_EMAIL;
        await personScript({ container: getContainer(), args: ["copy"] });
        expect(write.mock.calls).toEqual([["The shop keeps nothing under this email.\n"]]);
        write.mockRestore();
        expect(process.exitCode).toBe(1);
        process.exitCode = undefined;
      });

      it("shows what goes and what stays, then erases by the code", async () => {
        await delivered(nour);
        const order = await delivered();
        await bookOnSite(api, shop);
        await bookOnSite(api, shop, { email: monas });
        await quiet();

        const shown = await run("erase");
        expect(shown.code).toBeUndefined();
        expect(shown.said).toMatch(/^This goes for good:\n {6}1 {2}consultations\n/);
        expect(shown.said).toMatch(/and notes:\n {6}1 {2}orders\n/);
        expect(shown.said).toContain(`\n  Their orders: ${String(order.number)}.\n`);
        expect(shown.said).toContain(
          "with their mobile and no email, which may be a relative's:\n",
        );
        expect(shown.said).toContain(`  ${dayAhead(2)}, ${HERS.name}\n`);
        expect(shown.said).toMatch(/the same mobile and another email, and are left alone: \d+\./);
        expect(shown.said).toContain("The pages of their orders close");
        expect(shown.said).toContain("the emails about them in the team's own inbox");
        expect(shown.said).toContain("after 30 days");

        expect(await run("erase", codeIn(shown.said), "and-by-mobile")).toMatchObject({
          said: expect.stringMatching(/^They are erased\.\n/),
          code: undefined,
        });
        for (const action of ["copy", "erase"]) {
          expect(await run(action)).toEqual({
            said: "The shop keeps nothing under this email.\n",
            code: 1,
          });
        }
      });

      it("shows someone with little, and says so when it changed", async () => {
        await newsletter(monas);
        await quiet();

        const { said } = await run("erase");
        expect(said).toMatch(/and notes:\n {6}nothing\n/);
        expect(said).not.toMatch(/their mobile alone|same mobile|pages of their orders/);
        expect(await run("erase", "other")).toEqual({
          said: expect.stringMatching(/^Nobody was erased: something of theirs has changed/),
          code: 1,
        });
      });

      it("says what has to end first, or where the email would stay", async () => {
        const order = await place();
        await quiet();
        const first = {
          said: `Nobody was erased. First:\n  Orders not delivered or cancelled yet: ${String(order.number)}.\n`,
          code: 1,
        };
        expect(await run("erase")).toEqual(first);
        const { fingerprint } = (await plan()) as PersonPlan;
        expect(await run("erase", fingerprint)).toEqual(first);

        await deliver(api, shop, order.orderId);
        await describePiece(monas);
        await toldPanel(api, shop, order.orderId);
        await quiet();
        const { said } = await run("erase");
        expect(await run("erase", codeIn(said))).toEqual({
          said: expect.stringMatching(/^Nobody was erased: .* still be in product\.\n/),
          code: 1,
        });
      });

      it("names no order when it is about the team", async () => {
        const invited = { email: monas, role: "workshop" };
        await api.post("/admin/team", invited, shop.admin);

        expect(await run("erase")).toEqual({
          said: "Nobody was erased. First:\n  This is someone who works or has worked for the shop, whose name stays on what they did.\n",
          code: 1,
        });
      });
    });
  },
});
