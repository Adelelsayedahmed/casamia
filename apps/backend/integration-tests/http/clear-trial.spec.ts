import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import {
  clearTrial,
  examplesLeft,
  readTrial,
  type TrialPlan,
} from "../../src/lib/launch/clear-trial";
import { CLEARED, KEPT, PARTLY } from "../../src/lib/launch/trial-tables";
import clearTrialScript, { NOTHING_TO_CLEAR } from "../../src/scripts/clear-trial";
import { runPlaceholderCatalogue } from "../../src/scripts/placeholder-catalogue";
import { PLACEHOLDER_CATEGORIES } from "../../src/scripts/seed-data/placeholder-catalogue";
import {
  PLACEHOLDER_COLLECTIONS,
  PLACEHOLDER_FABRICS,
  PLACEHOLDER_PRODUCTS,
} from "../../src/scripts/seed-data/placeholder-products";
import { signInCustomer } from "../accounts";
import { bookOnSite } from "../consultations";
import { type Db, everything, tablesOf, without } from "../database";
import {
  addCode,
  addSized,
  addStocked,
  applyCode,
  askReturn,
  askToCancel,
  cancelPaid,
  cartPayment,
  changeReturn,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  placeBag,
  placeLines,
  placeOnline,
  type PlacedAnswer,
  quoteReturn,
  readyBag,
  requestPayment,
  type ReturnBody,
  ruleIds,
  seenToSettle,
  setFees,
  type Shop,
  until,
} from "../helpers";
import { usePaymob } from "../paymob";
import { useShopSite } from "../shop-site";

// Feature 006 T046, US3, FR-029, FR-030, SC-008, data-model.md "Clearing the trial",
// contracts/commands.md "clear-trial.sh": the trial's orders, people and example pieces go, and the
// shop is as it was without them, to the last row of every table.
jest.setTimeout(400_000);

const paymob = usePaymob();
const nameOf = ({ name }: { name: { en: string } }) => name.en;
const TEST_SHOP = { SITE_INDEXABLE: "false", PAYMOB_SECRET_KEY: "egy_sk_test_1" };

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const db = dbConnection as unknown as Db;
    useShopSite(["/en/products/nile-sofa", "/en/collections/quiet-linen", "/en/shop"]);
    let shop: Shop;

    const planned = async () => {
      const result = await readTrial(getContainer(), TEST_SHOP);
      if ("refused" in result) throw new Error(`Refused: ${result.refused.join(", ")}`);
      return result.plan;
    };
    const clear = async (plan: TrialPlan) =>
      clearTrial(getContainer(), plan.fingerprint, TEST_SHOP);
    const countIn = (list: TrialPlan["goes"]) =>
      Object.fromEntries(list.map(({ what, count }) => [what, count]));
    const variantOf = async (handle: string) => {
      const [product] = await getContainer()
        .resolve(Modules.PRODUCT)
        .listProducts({ handle }, { relations: ["variants"] });
      return { productId: product?.id as string, variantId: product?.variants[0]?.id as string };
    };
    const place = (...variantIds: string[]) =>
      placeLines(
        api,
        shop,
        variantIds.map((variantId) => ({ variantId })),
      );
    /** Once the emails of the orders placed went: the worker sends them a moment later. */
    const told = async (orders: number) =>
      until(
        async () => (await db.raw("select id from notification where status = 'success'")).rows,
        (sent) => sent.length === orders * 2,
      );
    const payOnline = async (variantId: string) => {
      const { cartId, bag } = await readyBag(api, shop, variantId);
      const { paymobUrl } = (await placeOnline(api, shop, cartId, bag.total)).data;
      await paymob.pay(api, paymobUrl);
      return ((await cartPayment(api, shop, cartId)) as unknown as PlacedAnswer).orderId;
    };

    beforeEach(async () => {
      await paymob.settings({ outage: false });
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("knows every table of the database, each on one list", async () => {
      const lists = [...CLEARED, ...KEPT, ...Object.keys(PARTLY)];
      expect(new Set(lists).size).toBe(lists.length);
      // `medusa db:migrate` keeps its own list of scripts; a test's database is made without it.
      expect(lists.sort()).toEqual([...(await tablesOf(db)), "script_migrations"].sort());
    });

    it("leaves the shop as it was without the trial, to the last row", async () => {
      const container = getContainer();
      // The example catalogue also gives the shop's own categories their lines and photos, which stay.
      await runPlaceholderCatalogue(container);
      expect(await clear(await planned())).toMatchObject({ left: [] });
      expect((await planned()).goes).toEqual([]);

      // The owner's own: a piece with stock, one in custom sizes, a collection and a code.
      const bench = await addStocked(api, shop, "Siwa bench", { stock: 5, backorder: true });
      const daybed = await addSized(api, shop, "Dahab daybed", [
        {
          options: { Size: "220 cm" },
          sides: { length: 220, width: 95, height: 85 },
          price: 9_000,
        },
      ]);
      await api.post(
        `/admin/products/${daybed.id}/custom-size-rule`,
        { rule_id: (await ruleIds(api, shop)).Sofa },
        shop.admin,
      );
      const own = { title: "Our own", handle: "our-own", metadata: { rank: 9 } };
      const { data: made } = await api.post<{ collection: { id: string } }>(
        "/admin/collections",
        own,
        shop.admin,
      );
      await api.post(
        `/admin/collections/${made.collection.id}/products`,
        { add: [bench.productId] },
        shop.admin,
      );
      await addCode(api, shop, "WELCOME");
      const before = await everything(db);

      // The trial: the example pieces again, and every kind of order with all that follows one.
      await runPlaceholderCatalogue(container);
      const sofa = await variantOf("nile-sofa");
      const glasses = await variantOf("rosetta-glasses");
      const look = {
        name: "Both of them",
        name_ar: "",
        category_id: null,
        hidden: false,
        pins: [
          { x: 10, y: 10, product_id: sofa.productId },
          { x: 20, y: 20, product_id: bench.productId },
        ],
      };
      const { data: both } = await api.post<{ look: { id: string } }>(
        "/admin/looks",
        look,
        shop.admin,
      );
      const cash = await place(sofa.variantId, bench.variantId, glasses.variantId);
      await requestPayment(api, shop, cash.orderId, 5_000);
      const waiting = await place(glasses.variantId);
      await askToCancel(api, shop, waiting);
      const online = await payOnline(sofa.variantId);
      await cancelPaid(api, shop, online);
      const back = await place(glasses.variantId);
      await deliver(api, shop, back.orderId);
      const [line] = (await orderPage(api, shop, back)).lines;
      const lineId = line?.id as string;
      const asked: ReturnBody = {
        items: [{ lineId, quantity: 1, reason: "changed_mind" }],
        backBy: "showroom",
      };
      const { offered } = await quoteReturn(api, shop, back, asked);
      await askReturn(api, shop, back, asked);
      const { rows } = await db.raw("select id from return_request");
      const returnId = rows[0]?.id as string;
      await changeReturn(api, shop.admin, returnId, "accept");
      await changeReturn(api, shop.admin, returnId, "receive", {
        items: [{ lineId, condition: "good", sellAgain: true }],
      });
      await changeReturn(api, shop.admin, returnId, "settle", {
        amount: offered,
        seen: await seenToSettle(api, shop, back.orderId),
      });
      const coded = await readyBag(api, shop, bench.variantId);
      const { total } = (await applyCode(api, shop, coded.cartId, "WELCOME")).data;
      await placeBag(api, shop, coded.cartId, total);
      await readyBag(api, shop, sofa.variantId);
      await bookOnSite(api, shop);
      await signInCustomer(api, shop, "nour@example.com");

      const plan = await planned();
      expect(plan.named.pieces).toHaveLength(PLACEHOLDER_PRODUCTS.length);
      expect(countIn(plan.goes)).toMatchObject({
        orders: expect.any(Number),
        "returns asked for": 1,
        consultations: 1,
        pieces: PLACEHOLDER_PRODUCTS.length,
        sales: 1,
      });
      expect(countIn(plan.stays)).toMatchObject({ pieces: 2, collections: 1, looks: 1 });
      // Its stock was set aside by a trial order.
      expect(plan.recount).toEqual(["Siwa bench"]);

      expect(await clear(plan)).toMatchObject({ left: [] });
      const after = await everything(db);
      for (const table of CLEARED) expect([table, after.get(table)]).toEqual([table, []]);
      // The owner's look lost its example piece, and that is all.
      const { data: kept } = await api.get<{ looks: { id: string; pins: unknown[] }[] }>(
        "/admin/looks",
        shop.admin,
      );
      expect(kept.looks).toMatchObject([
        { id: both.look.id, pins: [{ product_id: bench.productId }] },
      ]);
      await api.delete(`/admin/looks/${both.look.id}`, shop.admin);

      const changes: Record<string, string[]> = {
        // What a trial order set aside or took is not put back by itself: the piece is named.
        inventory_level: ["updated_at", "stocked_quantity", "raw_stocked_quantity"],
        promotion: ["updated_at"],
        // The fabric library, which the example fabrics were added to.
        product_option: ["updated_at"],
        promotion_campaign_budget: ["updated_at"],
      };
      const ofTheLook = ["look", "look_pin", "product_product_look_look_pin", "translation"];
      for (const [table, rows] of after) {
        // The words the trial's orders were placed under stay, and may still be the page's.
        if (table === "site_content_version" || (CLEARED as readonly string[]).includes(table)) {
          continue;
        }
        const was = before.get(table) as string[];
        if (ofTheLook.includes(table)) {
          // Deleted in the back office just now, which keeps the row and its day.
          expect([table, rows]).toEqual([table, expect.arrayContaining(was)]);
          continue;
        }
        const less = changes[table] ?? [];
        expect([table, without(rows, ...less)]).toEqual([table, without(was, ...less)]);
      }
      // A code can be used as often as on its first day, and nothing of a piece is set aside.
      const { rows: used } = await db.raw(
        `select (select coalesce(sum(used), 0) from promotion)::int as codes,
           (select coalesce(sum(reserved_quantity), 0) from inventory_level)::int as aside`,
      );
      expect(used).toEqual([{ codes: 0, aside: 0 }]);
      // The shop goes on: its piece can be ordered.
      await place(bench.variantId);
      // And there is nothing to clear but that.
      expect(countIn((await planned()).goes)).toMatchObject({ orders: 1, customers: 1 });
    });

    describe("what the owner made with the examples", () => {
      it("stays: an example collection, tag, fabric or photo that a piece of theirs has too", async () => {
        const container = getContainer();
        await runPlaceholderCatalogue(container);
        const products = container.resolve(Modules.PRODUCT);
        const [linen] = await products.listProductCollections({ handle: "quiet-linen" });
        const [velvet] = await products.listProductOptionValues({ value: "Velvet" });
        const [oak] = await products.listProductTags({ value: "Oak" });
        await addSized(api, shop, "Siwa bench", [{ options: { Fabric: "Velvet" }, price: 9_000 }], {
          options: [{ id: velvet?.option_id, value_ids: [velvet?.id] }],
          collection_id: linen?.id,
          tags: [{ id: oak?.id }],
        });
        const plan = await planned();
        expect(countIn(plan.stays)).toMatchObject({
          pieces: 1,
          collections: 1,
          tags: 1,
          "fabrics, sizes and colours": 1,
        });
        await clear(plan);
        expect(await products.listProductCollections({})).toMatchObject([{ id: linen?.id }]);
        expect(await products.listProductTags({})).toMatchObject([{ id: oak?.id }]);
        expect(await products.listProductOptionValues({})).toMatchObject([{ id: velvet?.id }]);
      });

      it("stays: a piece, a fabric or a collection with photos of their own, at its old address", async () => {
        const container = getContainer();
        await runPlaceholderCatalogue(container);
        const products = container.resolve(Modules.PRODUCT);
        const swatches = await variantOf("fabric-swatches");
        const url = "http://localhost:9000/static/my-swatches.jpg";
        await api.post(
          `/admin/products/${swatches.productId}`,
          { images: [{ url }], thumbnail: url },
          shop.admin,
        );
        const [linen] = await products.listProductCollections({ handle: "quiet-linen" });
        const [boucle] = await products.listProductOptionValues({ value: "Bouclé" });
        for (const owner of [{ collection_id: linen?.id }, { option_value_id: boucle?.id }]) {
          const photo = { url, file_id: "my-swatches.jpg", alt_en: "Ours", alt_ar: "لنا" };
          await api.post("/admin/category-images", { ...owner, ...photo }, shop.admin);
        }
        // The swatches hold the other two fabrics, as their choices.
        const plan = await planned();
        expect(plan.named.pieces).not.toContain("Fabric swatches");
        await clear(plan);
        expect(await products.listProducts({})).toMatchObject([{ handle: "fabric-swatches" }]);
        expect(await products.listProductCollections({})).toMatchObject([{ id: linen?.id }]);
        // The shop's own categories stay with the examples' photos until they get others, and so do
        // the two fabrics that the swatches still hold.
        const { examples, photos } = await examplesLeft(container);
        expect(examples).toEqual([]);
        expect(photos.sort()).toEqual(
          [...PLACEHOLDER_CATEGORIES.map(nameOf), "Linen", "Velvet"].sort(),
        );
      });

      it("keep their photo files, which no backup holds, and are named when they go", async () => {
        const container = getContainer();
        await runPlaceholderCatalogue(container);
        const files = container.resolve(Modules.FILE);
        const own: string[] = [];
        const upload = async (filename: string) => {
          const content = Buffer.from("a photo").toString("base64");
          const { id, url } = await files.createFiles({
            filename,
            mimeType: "image/jpeg",
            content,
            access: "public",
          });
          own.push(id);
          return { id, url };
        };
        // Photos added to an example that still shows its own, which so is one still.
        const sofa = await variantOf("nile-sofa");
        const { data } = await api.get<{ product: { images: { id: string; url: string }[] } }>(
          `/admin/products/${sofa.productId}`,
          shop.admin,
        );
        const images = data.product.images.map(({ id, url }) => ({ id, url }));
        const added = await upload("my-sofa.jpg");
        await api.post(
          `/admin/products/${sofa.productId}`,
          { images: [...images, { url: added.url }], thumbnail: added.url },
          shop.admin,
        );
        // A look of example pieces, in a photo of their own room.
        const room = await upload("my-half-linen-room.jpg");
        const { data: made } = await api.post<{ look: { id: string } }>(
          "/admin/looks",
          {
            name: "Our showroom",
            name_ar: "",
            category_id: null,
            hidden: false,
            pins: [{ x: 10, y: 10, product_id: sofa.productId }],
          },
          shop.admin,
        );
        const photo = { url: room.url, file_id: room.id, alt_en: "Ours", alt_ar: "لنا" };
        await api.post("/admin/category-images", { look_id: made.look.id, ...photo }, shop.admin);
        // A piece of their own, deleted in the back office.
        const stool = await upload("my-stool.jpg");
        const bench = await addStocked(api, shop, "Dahab stool", { stock: 0, backorder: true });
        await api.post(
          `/admin/products/${bench.productId}`,
          { images: [{ url: stool.url }], thumbnail: stool.url },
          shop.admin,
        );
        await api.delete(`/admin/products/${bench.productId}`, shop.admin);

        const plan = await planned();
        expect(plan.named.pieces).not.toContain("Dahab stool");
        expect(plan.named.deleted).toEqual(["Dahab stool"]);
        expect(plan.named.looks).toContain("Our showroom");
        expect(plan.named.collections).toEqual(
          PLACEHOLDER_COLLECTIONS.map(({ title }) => title.en).sort(),
        );
        expect(plan.named.fabrics).toEqual(PLACEHOLDER_FABRICS.map(nameOf).sort());
        expect(await clear(plan)).toMatchObject({ left: [] });
        expect(own).toHaveLength(3);
        for (const id of own) expect((await files.getAsBuffer(id)).toString()).toBe("a photo");
        // The example's own file is gone.
        const first = images[0]?.url.split("/").at(-1) as string;
        await expect(files.getAsBuffer(first)).rejects.toThrow();
        await files.deleteFiles(own);
      });

      it("are told of their links to what went", async () => {
        await runPlaceholderCatalogue(getContainer());
        const href = "/collections/quiet-linen";
        const value = [{ label: { en: "Linen", ar: "كتان" }, href }];
        await api.post("/admin/site-content/more_links", { value, version: 0 }, shop.admin);
        expect((await planned()).links).toEqual([`more_links: ${href}`]);
      });
    });

    describe("nothing is changed", () => {
      const unchanged = async (work: () => Promise<unknown>) => {
        const before = await everything(db);
        const answer = await work();
        expect(await everything(db)).toEqual(before);
        return answer;
      };

      it("by looking, and by clearing what is not what was shown", async () => {
        const bench = await addStocked(api, shop, "Siwa bench", { stock: 0, backorder: true });
        await place(bench.variantId);
        await told(1);
        const plan = (await unchanged(planned)) as TrialPlan;
        await place(bench.variantId);
        await told(2);
        expect(await unchanged(() => clear(plan))).toBeNull();
      });

      it("when it fails half-way", async () => {
        const bench = await addStocked(api, shop, "Siwa bench", { stock: 0, backorder: true });
        await place(bench.variantId);
        await told(1);
        const plan = await planned();
        // One of the last tables refuses.
        await db.raw(
          `create function keep_it() returns trigger as $$ begin raise exception 'kept'; end $$ language plpgsql`,
        );
        await db.raw(
          "create trigger keep_it before delete on customer for each row execute function keep_it()",
        );
        await unchanged(() => expect(clear(plan)).rejects.toThrow("kept"));
        await db.raw("drop function keep_it cascade");
      });

      it("when the shop is open, its money is real, or a table is new", async () => {
        const container = getContainer();
        const { fingerprint } = await planned();
        const refused = async (env: Record<string, string>) => {
          const look = await readTrial(container, { ...TEST_SHOP, ...env });
          expect(await clearTrial(container, fingerprint, { ...TEST_SHOP, ...env })).toEqual(look);
          return "refused" in look ? look.refused : [];
        };
        expect(await refused({ SITE_INDEXABLE: "true" })).toEqual(["open"]);
        expect(await refused({ PAYMOB_SECRET_KEY: "egy_sk_live_1" })).toEqual(["live_keys"]);

        const bench = await addStocked(api, shop, "Siwa bench", { stock: 0, backorder: true });
        await payOnline(bench.variantId);
        await db.raw(
          `update payment set data = data || '{"client_secret": "egy_csk_live_1"}'::jsonb`,
        );
        expect(await refused({})).toEqual(["live_payment"]);
        await db.raw("create table made_tomorrow (id text)");
        expect(await refused({ SITE_INDEXABLE: "true" })).toEqual([
          "open",
          "live_payment",
          "new_table",
        ]);
        await db.raw("drop table made_tomorrow");
      });
    });

    it("names the photo files it could not delete, and clears the rest", async () => {
      const container = getContainer();
      await runPlaceholderCatalogue(container);
      const files = container.resolve(Modules.FILE);
      const away = jest
        .spyOn(files, "deleteFiles")
        .mockImplementationOnce(() => Promise.reject(new Error("the storage is away")))
        // Refused, which Medusa's S3 storage doesn't tell: the file is still there.
        .mockImplementationOnce(() => Promise.resolve());
      const result = await clear(await planned());
      away.mockRestore();
      expect(result).toMatchObject({
        left: [1, 2].map((): unknown =>
          expect.stringMatching(/^http:\/\/localhost:9000\/static\/.+\.jpg$/),
        ),
      });
      expect((await planned()).goes).toEqual([]);
    });

    describe("the command", () => {
      const run = async (...args: string[]) => {
        const said: string[] = [];
        const write = jest.spyOn(process.stdout, "write").mockImplementation((text) => {
          said.push(String(text));
          return true;
        });
        process.exitCode = undefined;
        await clearTrialScript({ container: getContainer(), args });
        write.mockRestore();
        const code = process.exitCode as number | undefined;
        process.exitCode = undefined;
        return { said: said.join(""), code };
      };
      const { SITE_INDEXABLE, PAYMOB_SECRET_KEY } = process.env;
      afterEach(() => {
        Object.assign(process.env, { PAYMOB_SECRET_KEY });
        if (SITE_INDEXABLE === undefined) delete process.env.SITE_INDEXABLE;
      });

      it("shows what goes and what stays, clears it by its code, and then finds nothing", async () => {
        await runPlaceholderCatalogue(getContainer());
        const bench = await addStocked(api, shop, "Siwa bench", { stock: 0, backorder: true });
        await place(bench.variantId);
        const href = "/collections/quiet-linen";
        const value = [{ label: { en: "Linen", ar: "كتان" }, href }];
        await api.post("/admin/site-content/more_links", { value, version: 0 }, shop.admin);

        const shown = await run();
        expect(shown.code).toBeUndefined();
        expect(shown.said).toMatch(/This goes for good[^]*\n +\d+ {2}orders\n/);
        expect(shown.said).toMatch(/The example pieces: .*Nile sofa/);
        expect(shown.said).toMatch(/\nLooks, with no piece left: .*The lakeside living room/);
        expect(shown.said).not.toContain("Pieces deleted in the back office before");
        expect(shown.said).toMatch(/This stays:[^]*\n +1 {2}pieces\n/);
        expect(shown.said).toContain("count their stock again: Siwa bench.");
        expect(shown.said).toContain(`  more_links: ${href}\n`);
        const code = /^Code: (\w{16})$/m.exec(shown.said)?.[1] as string;

        expect(await run("clear", "another")).toEqual({
          said: "Nothing was cleared: the shop has changed since this was shown. Start again.\n",
          code: 1,
        });
        const files = getContainer().resolve(Modules.FILE);
        const away = jest
          .spyOn(files, "deleteFiles")
          .mockImplementationOnce(() => Promise.reject(new Error("the storage is away")));
        const done = await run("clear", code);
        away.mockRestore();
        expect(done.code).toBeUndefined();
        expect(done.said).toMatch(/^The trial is cleared:\n/);
        expect(done.said).toMatch(/could not be deleted\. [^]*\n {2}http\S+\.jpg\n/);
        expect(done.said).not.toContain("Code:");

        expect(await run()).toEqual({
          said: "There is no trial to clear: no orders, customers or example pieces.\n",
          code: NOTHING_TO_CLEAR,
        });
      });

      it("says in words that it failed, and that nothing was cleared", async () => {
        const bench = await addStocked(api, shop, "Siwa bench", { stock: 0, backorder: true });
        await place(bench.variantId);
        const code = /^Code: (\w{16})$/m.exec((await run()).said)?.[1] as string;
        await db.raw(
          `create function keep_it() returns trigger as $$ begin raise exception 'kept'; end $$ language plpgsql`,
        );
        await db.raw(
          "create trigger keep_it before delete on customer for each row execute function keep_it()",
        );
        const failed = await run("clear", code);
        await db.raw("drop function keep_it cascade");
        expect(failed.code).toBe(1);
        expect(failed.said).toMatch(
          /^Nothing was cleared: it failed\. [^\n]+ the developer this:\n {2}.*kept\n$/,
        );
        expect(countIn((await planned()).goes)).toMatchObject({ orders: 1 });
      });

      it("says why it may not, in words, and no key", async () => {
        process.env.SITE_INDEXABLE = "true";
        process.env.PAYMOB_SECRET_KEY = "egy_sk_live_1";
        for (const args of [[], ["clear", "x"]]) {
          const { said, code } = await run(...args);
          expect(code).toBe(1);
          expect(said).toMatch(/^Nothing was cleared:\n {2}The shop is open[^]*live keys are set/);
          expect(said).not.toContain("egy_sk_live_1");
        }
      });
    });
  },
});
