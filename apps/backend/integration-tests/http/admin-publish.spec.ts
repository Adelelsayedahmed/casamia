import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, refusal, type Shop } from "../helpers";

// T014: a product is published only with a photo, an English name and a price on every choice
// (FR-005); drafts save freely.
jest.setTimeout(240_000);

const refused = (missing: string) => ({
  status: 400,
  message: `Cannot publish yet. Add ${missing}.`,
});
const egp = { currency_code: "egp", amount: 68_000 };
const sizes = (...prices: { currency_code: string; amount: number }[][]) => ({
  options: [{ title: "Size", values: ["220 cm", "250 cm"] }],
  variants: ["220 cm", "250 cm"].map((size, i) => ({
    title: size,
    options: { Size: size },
    manage_inventory: false,
    prices: prices[i] ?? [],
  })),
});

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    const statusOfProduct = async (id: string) =>
      (await getContainer().resolve(Modules.PRODUCT).retrieveProduct(id)).status;
    const create = (changes: Record<string, unknown>) =>
      api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, changes),
        shop.admin,
      );

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
    });

    describe("a new product created as published", () => {
      it.each([
        [{ images: [] }, "a photo"],
        [{ images: undefined }, "a photo"],
        [{ title: "   " }, "an English name"],
        [sizes([egp], []), 'a price for "250 cm"'],
        [sizes([{ currency_code: "usd", amount: 10 }], [egp]), 'a price for "220 cm"'],
        [{ options: [], variants: [] }, "a choice with a price"],
        [{ options: undefined, variants: undefined }, "a choice with a price"],
        [
          { images: [], title: "", ...sizes([], []) },
          'a photo; an English name; a price for "220 cm", "250 cm"',
        ],
      ])("refuses %j, naming what is missing", async (changes, missing) => {
        expect(await refusal(create(changes))).toEqual(refused(missing));
        expect(await getContainer().resolve(Modules.PRODUCT).listProducts()).toEqual([]);
      });

      it("refuses one with no name at all (Medusa's own check, before this one)", async () => {
        expect(await refusal(create({ title: undefined }))).toEqual({
          status: 400,
          message: "Invalid request: Field 'title' is required",
        });
      });

      it("is published with a photo, a name and every price", async () => {
        const { data } = await create(sizes([egp], [egp]));
        expect(await statusOfProduct(data.product.id)).toBe("published");
      });

      it("saves as a draft with nothing but a name", async () => {
        const { data } = await create({ status: "draft", images: [], ...sizes([], []) });
        expect(await statusOfProduct(data.product.id)).toBe("draft");
      });
    });

    describe("publishing a draft", () => {
      let id = "";
      const publish = (changes: Record<string, unknown> = {}) =>
        api.post(`/admin/products/${id}`, { status: "published", ...changes }, shop.admin);

      beforeEach(async () => {
        const { data } = await create({ status: "draft", images: [], ...sizes([egp], []) });
        id = data.product.id;
      });

      it("refuses while a photo and a price are missing, and keeps the draft", async () => {
        expect(await refusal(publish())).toEqual(refused('a photo; a price for "250 cm"'));
        expect(await refusal(publish({ title: "" }))).toEqual(
          refused('a photo; an English name; a price for "250 cm"'),
        );
        expect(await statusOfProduct(id)).toBe("draft");
      });

      it("publishes once the same request adds the photo and the price", async () => {
        const { data } = await api.get<{ product: { variants: { id: string; title: string }[] } }>(
          `/admin/products/${id}?fields=id,variants.id,variants.title`,
          shop.admin,
        );
        const unpriced = data.product.variants.find((v) => v.title === "250 cm");
        await publish({
          images: [{ url: "http://localhost:9000/static/nile.jpg" }],
          variants: [{ id: unpriced?.id, prices: [egp] }],
        });
        expect(await statusOfProduct(id)).toBe("published");
      });

      it("refuses when the same request takes a choice's price away", async () => {
        const { data } = await api.get<{ product: { variants: { id: string; title: string }[] } }>(
          `/admin/products/${id}?fields=id,variants.id,variants.title`,
          shop.admin,
        );
        const priced = data.product.variants.find((v) => v.title === "220 cm");
        const unpriced = data.product.variants.find((v) => v.title === "250 cm");
        expect(
          await refusal(
            publish({
              images: [{ url: "http://localhost:9000/static/nile.jpg" }],
              variants: [
                { id: priced?.id, prices: [] },
                { id: unpriced?.id, prices: [egp] },
              ],
            }),
          ),
        ).toEqual(refused('a price for "220 cm"'));
      });

      it("lets other edits of a draft through", async () => {
        await api.post(`/admin/products/${id}`, { title: "Nile sofa, deep" }, shop.admin);
        expect((await getContainer().resolve(Modules.PRODUCT).retrieveProduct(id)).title).toBe(
          "Nile sofa, deep",
        );
      });

      it("answers 404 for a product that does not exist", async () => {
        id = "prod_missing";
        expect((await refusal(publish())).status).toBe(404);
      });
    });

    // Code review of 16 Dec 2026: the check also runs on a change that does not say "published".
    describe("changing a product already in the shop", () => {
      let id = "";
      const change = (changes: Record<string, unknown>) =>
        api.post(`/admin/products/${id}`, changes, shop.admin);

      beforeEach(async () => {
        const { data } = await create(sizes([egp], [egp]));
        id = data.product.id;
      });

      it("refuses taking its last photo or a price away, and keeps it as it was", async () => {
        const { data } = await api.get<{ product: { variants: { id: string; title: string }[] } }>(
          `/admin/products/${id}?fields=id,variants.id,variants.title`,
          shop.admin,
        );
        const big = data.product.variants.find((v) => v.title === "250 cm");
        expect(await refusal(change({ images: [] }))).toEqual({
          status: 400,
          message: "Not saved: a product in the shop needs a photo.",
        });
        expect(await refusal(change({ variants: [{ id: big?.id, prices: [] }] }))).toEqual({
          status: 400,
          message: 'Not saved: a product in the shop needs a price for "250 cm".',
        });
        const product = await getContainer()
          .resolve(Modules.PRODUCT)
          .retrieveProduct(id, { relations: ["images"] });
        expect([product.status, product.images.length]).toEqual(["published", 1]);
      });

      it("lets other edits through, and lets it go back to draft without its photo", async () => {
        await change({ title: "Nile sofa, deep" });
        expect((await getContainer().resolve(Modules.PRODUCT).retrieveProduct(id)).title).toBe(
          "Nile sofa, deep",
        );
        await change({ status: "draft", images: [] });
        expect(await statusOfProduct(id)).toBe("draft");
      });
    });
  },
});
