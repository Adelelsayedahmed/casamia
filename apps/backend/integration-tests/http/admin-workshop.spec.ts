import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { hire } from "../accounts";
import {
  addLine,
  addMade,
  addPriced,
  addSized,
  cancelPaid,
  checkBag,
  deliver,
  fillDetails,
  type HttpClient,
  moveOrder,
  openBag,
  openShop,
  placeBag,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  refusedWith,
  ruleIds,
  setFees,
  type Shop,
  single,
  type StageName,
  statusOf,
} from "../helpers";

// T032, US1, FR-005, FR-006 and FR-017, contracts/admin-api.md "Lists": what the workshop has to make,
// with nothing in it about the customer or money, and the orders by stage for Sales.
jest.setTimeout(300_000);

interface ToMake {
  id: string;
  number: number;
  stage: StageName;
  dueDay: string | null;
  late: boolean;
  pieces: Record<string, unknown>[];
}

interface Staged {
  orders: {
    id: string;
    number: number;
    name: string;
    stage: string;
    dueDay: string | null;
    late: boolean;
    total: number;
  }[];
  count: number;
  open: Record<string, number>;
}

const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let nile: { productId: string; variantId: string };
    let workshop: Shop["admin"];

    const list = async (as = workshop) =>
      (await api.get<{ orders: ToMake[] }>("/admin/workshop", as)).data.orders;
    const numbers = async () => (await list()).map(({ number }) => number);
    const stages = async (query = "", as = shop.admin) =>
      (await api.get<Staged>(`/admin/order-stages${query}`, as)).data;
    const place = (...pieces: { variantId: string; quantity?: number }[]) =>
      placeLines(api, shop, pieces);
    const go = async ({ orderId }: PlacedAnswer, ...path: StageName[]) => {
      let from: StageName = "placed";
      for (const to of path) {
        await moveOrder(api, shop.admin, orderId, [from, to]);
        from = to;
      }
    };
    /** Gives the order another due day, as one placed earlier. */
    const dueOn = ({ orderId }: PlacedAnswer, due: string | null) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(
        `update order_progress set due_day = ${due === null ? "null" : `'${due}'`} where id = (
          select order_progress_id from order_order_order_progress_order_progress
          where order_id = '${orderId}')`,
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      nile = await addMade(api, shop, "Nile sofa", 68_000);
      workshop = (await hire(api, shop, "workshop")).as;
    });

    describe("the orders to make", () => {
      it("shows each order's pieces with photo, choices, custom size and quantity", async () => {
        const custom = await addSized(api, shop, "Sahel outdoor sofa", [
          {
            options: { Size: "220 cm", Fabric: "Velvet" },
            sides: { length: 220, width: 95, height: 80 },
            price: 68_000,
          },
          {
            options: { Size: "260 cm", Fabric: "Velvet" },
            sides: { length: 260, width: 95, height: 80 },
            price: 80_000,
          },
        ]);
        await api.post(
          `/admin/products/${custom.id}/custom-size-rule`,
          { rule_id: (await ruleIds(api, shop)).Sofa },
          shop.admin,
        );
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const cartId = await openBag(api, shop);
        await addLine(api, shop, cartId, nile.variantId, { quantity: 2 });
        await addLine(api, shop, cartId, custom.variants["220 cm / Velvet"] as string, {
          custom_size: { length_cm: 242, width_cm: 100, height_cm: 85 },
        });
        await addLine(api, shop, cartId, chair.variantId);
        await fillDetails(api, shop, cartId);
        const { total } = await checkBag(api, shop, cartId);
        // The team reads English, whatever language the customer ordered in.
        const { data: order } = await placeBag(api, shop, cartId, total, "ar");

        const photo = "http://localhost:9000/static/nile.jpg";
        const expected = {
          id: order.orderId,
          number: order.number,
          stage: "placed",
          dueDay: day(42),
          late: false,
          pieces: [
            {
              photo,
              name: "Nile sofa",
              options: [{ name: "Size", value: "220 cm" }],
              customSize: null,
              quantity: 2,
              madeToOrder: true,
            },
            {
              photo,
              name: "Sahel outdoor sofa",
              // Its size is the custom one.
              options: [{ name: "Fabric", value: "Velvet" }],
              customSize: { lengthCm: 242, widthCm: 100, heightCm: 85 },
              quantity: 1,
              madeToOrder: true,
            },
            {
              photo,
              name: "Aswan armchair",
              options: [{ name: "Size", value: "220 cm" }],
              customSize: null,
              quantity: 1,
              madeToOrder: false,
            },
          ],
        };
        expect(await list()).toEqual([expected]);
        expect((await api.get(`/admin/workshop/${order.orderId}`, workshop)).data).toEqual({
          ...expected,
          next: "in_production",
          back: [],
        });
      });

      it("lists placed, in production and in quality check, the earliest due day first", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const orders: PlacedAnswer[] = [];
        for (let made = 0; made < 5; made += 1) orders.push(await place(nile));
        const [soon, late, undated, sameDay, ready] = orders as [
          PlacedAnswer,
          PlacedAnswer,
          PlacedAnswer,
          PlacedAnswer,
          PlacedAnswer,
        ];
        const stock = await place(chair);
        await go(soon, "in_production");
        await go(late, "in_production", "quality_check");
        await go(ready, "in_production", "quality_check", "ready");
        await dueOn(soon, day(3));
        await dueOn(sameDay, day(3));
        await dueOn(late, day(-2));
        await dueOn(undated, null);
        const now = await list();
        expect(now.map(({ number, stage, late }) => [number, stage, late])).toEqual([
          [late.number, "quality_check", true],
          [soon.number, "in_production", false],
          [sameDay.number, "placed", false],
          [undated.number, "placed", false],
        ]);
        expect(now.map(({ number }) => number)).not.toContain(stock.number);
        // Every role reads the same.
        expect(await list(shop.admin)).toEqual(now);
      });

      it("leaves an order out as it is ready, delivered or cancelled, and takes it back with a move back", async () => {
        const [one, two, three] = [await place(nile), await place(nile), await place(nile)];
        expect(await numbers()).toEqual([one.number, two.number, three.number]);
        await go(one, "in_production", "quality_check", "ready");
        await deliver(api, shop, two.orderId);
        await cancelPaid(api, shop, three.orderId);
        expect(await numbers()).toEqual([]);
        await moveOrder(api, workshop, one.orderId, ["ready", "in_production"]);
        expect(await numbers()).toEqual([one.number]);
      });

      it("still says what was ordered once the choice or the product is deleted", async () => {
        const order = await place(nile);
        // Medusa keeps a choice while an order holds its stock; the owner can let go of it by hand.
        const { data } = await api.get<{ reservations: { id: string }[] }>(
          "/admin/reservations",
          shop.admin,
        );
        await api.delete(`/admin/reservations/${single(data.reservations).id}`, shop.admin);
        const product = `/admin/products/${nile.productId}`;
        const now = [
          {
            number: order.number,
            pieces: [{ name: "Nile sofa", options: [{ name: "Choice", value: "220 cm" }] }],
          },
        ];
        await api.delete(`${product}/variants/${nile.variantId}`, shop.admin);
        expect(await list()).toMatchObject(now);
        await api.delete(product, shop.admin);
        expect(await list()).toMatchObject(now);
      });

      it("answers an empty list before the first order", async () => {
        expect(await list()).toEqual([]);
      });
    });

    describe("one order", () => {
      it("shows one just made ready, so a mistake can be put right, and no other", async () => {
        const order = await place(nile);
        await go(order, "in_production", "quality_check");
        const { data } = await moveOrder<ToMake & { next: null; back: string[] }>(
          api,
          workshop,
          order.orderId,
          ["quality_check", "ready"],
        );
        // The workshop's own view, never the panel.
        expect(Object.keys(data).sort()).toEqual([
          "back",
          "dueDay",
          "id",
          "late",
          "next",
          "number",
          "pieces",
          "stage",
        ]);
        expect(data).toMatchObject({
          stage: "ready",
          next: null,
          back: ["in_production", "quality_check"],
        });
        expect((await api.get(`/admin/workshop/${order.orderId}`, workshop)).data).toEqual(data);

        const stock = await place(await addPriced(api, shop, "Aswan armchair", 12_000));
        await cancelPaid(api, shop, order.orderId);
        for (const id of [stock.orderId, order.orderId, "order_unknown"]) {
          expect(await refusedWith(api.get(`/admin/workshop/${id}`, workshop))).toMatchObject({
            status: 404,
            data: { code: "not_found" },
          });
        }
      });
    });

    it("tells the Workshop nothing about the customer or money, in any answer (FR-017)", async () => {
      const order = await place({ ...nile, quantity: 2 });
      await recordPayment(api, shop, order.orderId, { amount: 41_250, note: "At the showroom" });
      const answers = [
        (await api.get("/admin/workshop", workshop)).data,
        (await api.get(`/admin/workshop/${order.orderId}`, workshop)).data,
        (await moveOrder(api, workshop, order.orderId, ["placed", "in_production"])).data,
        (await refusedWith(moveOrder(api, workshop, order.orderId, ["placed", "in_production"])))
          .data,
      ].map((answer) => JSON.stringify(answer));
      expect(answers[1]).toContain("Nile sofa");
      const secrets = [
        "Mona",
        "Hassan",
        "mona@",
        "1012345678",
        "1234 5678",
        "Alexandria",
        "eg-alx",
        "Smouha",
        "Fawzy",
        "showroom",
        "price",
        "total",
        "paid",
        // The piece, its two together, the fee, the total and the payment.
        ...[68_000, 136_000, 1_500, 137_500, 41_250].flatMap((amount) => [
          String(amount),
          amount.toLocaleString("en"),
        ]),
      ];
      for (const answer of answers) {
        for (const secret of secrets) {
          expect({ secret, told: answer.toLowerCase().includes(secret.toLowerCase()) }).toEqual({
            secret,
            told: false,
          });
        }
      }
      expect(await statusOf(api.get("/admin/order-stages", workshop))).toBe(403);
      expect(await statusOf(api.get(`/admin/orders/${order.orderId}/casamia`, workshop))).toBe(403);
    });

    describe("the orders by stage", () => {
      it("filters by stage or late, with who it is for and its total, and counts what is open", async () => {
        const chair = await addPriced(api, shop, "Aswan armchair", 12_000);
        const placed = await place(nile);
        const making = await place(nile);
        const checking = await place(nile);
        const ready = await place(chair);
        const delivered = await place(chair);
        const cancelled = await place(nile);
        await go(making, "in_production");
        await go(checking, "in_production", "quality_check");
        await go(ready, "ready");
        await deliver(api, shop, delivered.orderId);
        await cancelPaid(api, shop, cancelled.orderId);
        await dueOn(making, day(-1));
        await dueOn(checking, day(-5));
        // Over long ago: not late.
        await dueOn(cancelled, day(-9));

        const { as } = await hire(api, shop, "sales");
        const open = { placed: 1, in_production: 1, quality_check: 1, ready: 1, late: 2 };
        expect(await stages("", as)).toEqual({
          orders: [
            [cancelled, "cancelled", day(-9), false, 69_500],
            [delivered, "delivered", null, false, 13_500],
            [ready, "ready", null, false, 13_500],
            [checking, "quality_check", day(-5), true, 69_500],
            [making, "in_production", day(-1), true, 69_500],
            [placed, "placed", day(42), false, 69_500],
          ].map(([order, stage, dueDay, late, total]) => ({
            id: (order as PlacedAnswer).orderId,
            number: (order as PlacedAnswer).number,
            name: "Mona Hassan",
            stage,
            dueDay,
            late,
            total,
          })),
          count: 6,
          open,
        });
        for (const [stage, order] of [
          ["placed", placed],
          ["in_production", making],
          ["quality_check", checking],
          ["ready", ready],
          ["delivered", delivered],
          ["cancelled", cancelled],
        ] as const) {
          const { orders, count, open: all } = await stages(`?stage=${stage}`);
          expect({ stage, orders: orders.map(({ number }) => number), count }).toEqual({
            stage,
            orders: [order.number],
            count: 1,
          });
          expect(all).toEqual(open);
        }
        // The most overdue first.
        const late = await stages("?late=true");
        expect(late.orders.map(({ number }) => number)).toEqual([checking.number, making.number]);
        expect((await stages("?late=true&stage=placed")).orders).toEqual([]);
      });

      it("answers a page at a time, and nothing at all before the first order", async () => {
        expect(await stages()).toEqual({
          orders: [],
          count: 0,
          open: { placed: 0, in_production: 0, quality_check: 0, ready: 0, late: 0 },
        });
        const [first, second, third] = [await place(nile), await place(nile), await place(nile)];
        const page = async (query: string) => {
          const { orders, count } = await stages(query);
          return [orders.map(({ number }) => number), count];
        };
        expect(await page("?limit=2")).toEqual([[third.number, second.number], 3]);
        expect(await page("?limit=2&offset=2")).toEqual([[first.number], 3]);
        expect(await page("?limit=2&offset=4")).toEqual([[], 3]);
        for (const query of [
          "?stage=sent",
          "?late=false",
          "?limit=0",
          "?limit=51",
          "?offset=-1",
          "?q=Mona",
        ]) {
          expect(await refusedWith(stages(query) as never)).toMatchObject({
            status: 400,
            data: { code: "invalid" },
          });
        }
      });
    });
  },
});
