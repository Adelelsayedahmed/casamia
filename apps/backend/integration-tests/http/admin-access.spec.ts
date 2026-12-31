import { request, Server } from "node:http";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { hire } from "../accounts";
import * as lists from "../admin-routes";
import {
  addStocked,
  type HttpClient,
  openShop,
  orderPanel,
  type PlacedAnswer,
  placeLines,
  recordPayment,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";

// T009, US3, contracts/access.md, FR-013 to FR-018, SC-004: every address the running back office
// answers, Medusa's and ours, asked for as the Owner, Sales and the Workshop. Who may is written in
// ../admin-routes.ts; an address on none of its lists fails.
jest.setTimeout(600_000);

type Layer = {
  route?: { path: string; methods: Record<string, boolean> };
  handle: { stack?: Layer[] };
};

/** The server Medusa starts for this file, noted as it starts to listen. */
let app: { router: { stack: Layer[] } } | undefined;
const listen = jest.spyOn(Server.prototype, "listen");
const running = () =>
  (app ??= (listen.mock.contexts as Server[])
    .flatMap((server) => server.listeners("request"))
    .find((handler) => "router" in handler) as unknown as NonNullable<typeof app>);

/** Every `METHOD /admin/…` it answers, each changing part as `:id`. */
function registered(): string[] {
  const walk = (stack: Layer[]): string[] =>
    stack.flatMap(({ route, handle }) =>
      route === undefined
        ? walk(handle.stack ?? [])
        : Object.keys(route.methods).map((method) => `${method.toUpperCase()} ${route.path}`),
    );
  const all = walk(running().router.stack)
    // A check over many addresses (`{*splat}`) is not an address of its own.
    .filter((route) => route.includes(" /admin/") && !route.includes("*"))
    .map((route) => route.replace(/:\w+/g, ":id"));
  return [...new Set(all)].sort();
}

const routesOf = (list: string) =>
  list
    .trim()
    .split("\n")
    .flatMap((line) => {
      const [address, ...methods] = line.split(" ");
      return methods.map((method) => `${method} ${String(address)}`);
    });
const LISTS = Object.fromEntries(
  Object.entries(lists).map(([name, list]) => [name, routesOf(list)]),
) as Record<keyof typeof lists, string[]>;
/** An address to ask for, with an id no record has. */
const real = (route: string) => route.replaceAll(":id", "kind_0none");

type Answer = { status: number; code: string | undefined };

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;

    /**
     * Asks with nothing in the body. Medusa's `…/subscribe` addresses hold the line open and say
     * nothing until a workflow runs: let through, they are left after a second.
     */
    const ask = (route: string, authorization?: string) =>
      new Promise<Answer>((resolve, reject) => {
        const [method, path] = route.split(" ") as [string, string];
        const { port } = (listen.mock.contexts as Server[])
          .map((server) => server.address())
          .find((address) => address !== null && typeof address === "object") as { port: number };
        const headers = {
          ...(authorization === undefined ? {} : { authorization }),
          ...(method === "POST" ? { "content-type": "application/json" } : {}),
        };
        const asked = request({ port, method, path, headers }, (response) => {
          let text = "";
          response.on("data", (part: Buffer) => (text += part.toString()));
          response.on("end", () => {
            const code = text.startsWith("{")
              ? (JSON.parse(text) as { code?: string }).code
              : undefined;
            resolve({ status: response.statusCode as number, code });
          });
        });
        const holds = route.endsWith("/subscribe");
        asked.setTimeout(holds ? 1_000 : 20_000, () => {
          if (holds) resolve({ status: 200, code: undefined });
          asked.destroy(new Error(`No answer: ${route}`));
        });
        asked.on("error", reject);
        asked.end(method === "POST" ? "{}" : undefined);
      });
    /** Each route's answer, a few at a time. */
    const askAll = async (routes: string[], authorization?: string) => {
      const answers: [string, Answer][] = [];
      for (let at = 0; at < routes.length; at += 10) {
        const some = routes.slice(at, at + 10);
        const got = await Promise.all(some.map((route) => ask(real(route), authorization)));
        answers.push(...some.map((route, i): [string, Answer] => [route, got[i] as Answer]));
      }
      return answers;
    };
    /** The routes that did not answer this refusal. */
    const notRefusedAs = (answers: [string, Answer][], status: number, code: string | undefined) =>
      answers.filter(([, answer]) => answer.status !== status || answer.code !== code);
    /** Everything in the database, in one line for each table. */
    const everything = async () => {
      const db = dbConnection as { raw: (sql: string) => Promise<{ rows: { name: string }[] }> };
      const { rows } = await db.raw(
        "select tablename as name from pg_tables where schemaname = 'public' order by 1",
      );
      const tables: Record<string, unknown> = {};
      for (const { name } of rows) {
        const { rows: found } = await db.raw(
          `select count(*)::int as rows, md5(string_agg(t::text, '' order by t::text)) as seal from "${name}" t`,
        );
        tables[name] = found[0];
      }
      return tables;
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    it("has every address on exactly one list", () => {
      const listed = Object.values(LISTS).flat();
      expect(new Set(listed).size).toBe(listed.length);
      expect(registered()).toEqual([...listed].sort());
      expect(listed.length).toBeGreaterThan(400);
    });

    it("answers nobody who is not signed in, or signed in with a secret API key", async () => {
      const all = [
        ...LISTS.EVERYONE.filter((route) => route !== "GET /admin/feature-flags"),
        ...LISTS.MAKING,
        ...LISTS.SALES,
        ...LISTS.OWNER,
        ...LISTS.TEAM_PAGE,
        ...LISTS.PANEL,
        ...LISTS.ON_THE_SITE,
        ...LISTS.MONEY,
      ];
      const { data } = await api.post<{ api_key: { token: string } }>(
        "/admin/api-keys",
        { title: "A script", type: "secret" },
        shop.admin,
      );
      const before = await everything();
      const out = await askAll(all);
      expect(out.filter(([, { status }]) => status !== 401)).toEqual([]);
      const key = Buffer.from(`${data.api_key.token}:`).toString("base64");
      expect(notRefusedAs(await askAll(all, `Basic ${key}`), 401, "signed_out")).toEqual([]);
      const after = await everything();
      // Medusa notes when a key was last used.
      expect({ ...after, api_key: null }).toEqual({ ...before, api_key: null });
      expect((await ask("GET /admin/feature-flags")).status).toBe(200);
    });

    it("refuses Sales and the Workshop all the rest, and nothing is changed", async () => {
      const sales = (await hire(api, shop, "sales")).as.headers.authorization;
      const workshop = (await hire(api, shop, "workshop")).as.headers.authorization;
      // Both have opened the back office, so nothing of theirs is still to be written.
      await ask("GET /admin/users/me", sales);
      await ask("GET /admin/users/me", workshop);
      const before = await everything();
      const closed = [...LISTS.OWNER, ...LISTS.MONEY];
      expect(notRefusedAs(await askAll(closed, sales), 403, "not_your_role")).toEqual([]);
      expect(
        notRefusedAs(await askAll([...closed, ...LISTS.SALES], workshop), 403, "not_your_role"),
      ).toEqual([]);
      for (const who of [sales, workshop, shop.admin.headers.authorization]) {
        expect(notRefusedAs(await askAll(LISTS.TEAM_PAGE, who), 403, "use_team_page")).toEqual([]);
        expect(notRefusedAs(await askAll(LISTS.PANEL, who), 403, "use_casamia_panel")).toEqual([]);
        expect(
          notRefusedAs(await askAll(LISTS.ON_THE_SITE, who), 403, "order_on_the_site"),
        ).toEqual([]);
      }
      expect(await everything()).toEqual(before);
    });

    it("opens to each role what is on its list", async () => {
      const sales = (await hire(api, shop, "sales")).as.headers.authorization;
      const workshop = (await hire(api, shop, "workshop")).as.headers.authorization;
      const refused = (answers: [string, Answer][]) =>
        answers.filter(([, { status }]) => status === 401 || status === 403);
      const every = [...LISTS.EVERYONE, ...LISTS.MAKING];
      expect(refused(await askAll(every, workshop))).toEqual([]);
      expect(refused(await askAll([...every, ...LISTS.SALES], sales))).toEqual([]);
      const owner = shop.admin.headers.authorization;
      expect(refused(await askAll([...every, ...LISTS.SALES, ...LISTS.OWNER], owner))).toEqual([]);
      expect(notRefusedAs(await askAll(LISTS.MONEY, owner), 403, "use_casamia_panel")).toEqual([]);
    });

    it("is not got around by writing the address another way", async () => {
      const sales = (await hire(api, shop, "sales")).as.headers.authorization;
      for (const route of [
        "GET /admin/newsletter/",
        "GET /Admin/Newsletter",
        "GET /admin/newsletter?fields=/admin/orders",
        "GET /admin/%6eewsletter",
        "GET /admin//newsletter",
        "GET //admin/newsletter",
        "GET /admin/orders/../newsletter",
        "GET /admin/orders/..%2Fnewsletter",
        "GET /admin/team;/admin/orders",
        "HEAD /admin/newsletter",
        "OPTIONS /admin/newsletter",
        "PUT /admin/orders",
        "POST /admin/orders/export",
        "POST /ADMIN/invites/",
        "GET http://localhost/admin/newsletter",
      ]) {
        const { status } = await ask(route, sales);
        expect({ route, open: status < 400 && !route.startsWith("OPTIONS") }).toEqual({
          route,
          open: false,
        });
      }
    });

    it("lets Sales correct an order's address and the stock, and nothing else of them", async () => {
      const { as } = await hire(api, shop, "sales");
      await setFees(api, shop, { "eg-alx": 1_500 });
      const sofa = await addStocked(api, shop, "Nile sofa", { stock: 5, backorder: false });
      const { orderId } = await placeLines(api, shop, [{ variantId: sofa.variantId }]);
      const order = async () =>
        (
          await api.get<{
            order: { email: string; metadata: unknown; shipping_address: { city: string } };
          }>(`/admin/orders/${orderId}?fields=email,metadata,*shipping_address`, as)
        ).data.order;
      const before = await order();
      await api.post(`/admin/orders/${orderId}`, { email: "mona@example.com" }, as);
      await api.post(`/admin/orders/${orderId}`, { shipping_address: { city: "Smouha" } }, as);
      const now = await order();
      expect(now).toMatchObject({
        email: "mona@example.com",
        shipping_address: { city: "Smouha" },
      });
      for (const body of [
        { metadata: { kept: 1 } },
        { email: "x@example.com", metadata: {} },
        { locale: "ar" },
      ]) {
        const { status, data } = await refusedWith(api.post(`/admin/orders/${orderId}`, body, as));
        expect([status, data.code]).toEqual([403, "not_your_role"]);
      }
      expect(await order()).toEqual(now);
      expect(now.metadata).toEqual(before.metadata);

      const { data } = await api.get<{
        inventory_items: {
          id: string;
          location_levels: { location_id: string; stocked_quantity: number }[];
        }[];
      }>("/admin/inventory-items?fields=id,*location_levels", as);
      const item = data.inventory_items.find(({ location_levels }) => location_levels.length > 0);
      const at = `/admin/inventory-items/${String(item?.id)}/location-levels/${String(item?.location_levels[0]?.location_id)}`;
      expect(await statusOf(api.post(at, { stocked_quantity: 9 }, as))).toBe(200);
      expect(await statusOf(api.post(at, { incoming_quantity: 9 }, as))).toBe(403);
    });

    it("leaves an order's money to the Owner, also when it is paid while Sales looks", async () => {
      const { as } = await hire(api, shop, "sales");
      const salesShop = { ...shop, admin: as };
      await setFees(api, shop, { "eg-alx": 1_500 });
      const sofa = await addStocked(api, shop, "Nile sofa", { stock: 5, backorder: false });
      const place = () => placeLines(api, shop, [{ variantId: sofa.variantId }]);
      const can = async (placed: PlacedAnswer, who: Shop) =>
        (await orderPanel(api, who, placed.orderId)).money.can;
      const cancel = (placed: PlacedAnswer, body: unknown, who: Shop) =>
        api.post(`/admin/orders/${placed.orderId}/cancel-paid`, body, who.admin);

      const paid = await place();
      expect(await can(paid, salesShop)).toEqual({
        record: true,
        request: true,
        cancel: true,
        refund: false,
        removePayment: false,
        cancelPaid: false,
        settleReturn: false,
      });
      expect(await can(paid, shop)).toMatchObject({
        refund: true,
        removePayment: true,
        cancelPaid: true,
        settleReturn: true,
      });
      await recordPayment(api, salesShop, paid.orderId, { amount: 10_000 });
      for (const body of [{}, { kept: 0 }, { kept: 10_000 }]) {
        const { status, data } = await refusedWith(cancel(paid, body, salesShop));
        expect([status, data.code]).toEqual([403, "not_your_role"]);
      }
      const before = await orderPanel(api, shop, paid.orderId);
      expect(before).toMatchObject({ status: "placed", money: { paid: 10_000, refunds: [] } });
      expect(await statusOf(cancel(paid, { kept: 0 }, shop))).toBe(200);

      const unpaid = await place();
      expect(await statusOf(cancel(unpaid, {}, salesShop))).toBe(200);
      expect((await orderPanel(api, shop, unpaid.orderId)).status).toBe("cancelled");
    });
  },
});
