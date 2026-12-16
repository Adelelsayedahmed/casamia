import { beforeEach, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { type HttpClient, openShop, productBody, refusal, type Shop, statusOf } from "../helpers";

// T012: the "Photo descriptions" route writes ProductImage.metadata.alt_en and alt_ar
// (contracts/admin-api.md, data-model.md D8).
jest.setTimeout(240_000);

interface Image {
  id: string;
  url: string;
  rank: number;
  metadata: Record<string, unknown> | null;
}

const PHOTOS = ["front", "side", "detail"].map((name) => ({
  url: `http://localhost:9000/static/nile-${name}.jpg`,
}));

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let productId = "";
    let images: Image[] = [];

    const path = () => `/admin/products/${productId}/image-texts`;
    const save = (body: unknown) => api.post<{ images: Image[] }>(path(), body, shop.admin);
    const read = async () => {
      const { data } = await api.get<{ product: { images: Image[] } }>(
        `/admin/products/${productId}?fields=id,*images`,
        shop.admin,
      );
      return [...data.product.images].sort((a, b) => a.rank - b.rank);
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, { images: PHOTOS }),
        shop.admin,
      );
      productId = data.product.id;
      images = await read();
    });

    const [first, second] = [0, 1];

    it("writes each listed photo's descriptions and leaves the others", async () => {
      const id = (images[first] as Image).id;
      await save([{ image_id: id, alt_en: " Green sofa, front ", alt_ar: "كنبة خضراء من الأمام" }]);

      const after = await read();
      expect(after.map((i) => i.url)).toEqual(PHOTOS.map((p) => p.url));
      expect(after.map((i) => i.id)).toEqual(images.map((i) => i.id));
      expect(after[first]?.metadata).toEqual({
        alt_en: "Green sofa, front",
        alt_ar: "كنبة خضراء من الأمام",
      });
      expect(after[second]?.metadata ?? {}).toEqual({});
    });

    it("clears a description saved empty and keeps the photo's other metadata", async () => {
      const id = (images[second] as Image).id;
      await save([{ image_id: id, alt_en: "The sofa in a living room", alt_ar: "الكنبة" }]);
      const { data } = await api.get<{ product: { images: Image[] } }>(
        `/admin/products/${productId}?fields=id,*images`,
        shop.admin,
      );
      expect(data.product.images.find((i) => i.id === id)?.metadata).toMatchObject({
        alt_en: "The sofa in a living room",
      });

      await save([{ image_id: id, alt_en: "", alt_ar: "  " }]);
      expect((await read())[second]?.metadata ?? {}).toEqual({});
    });

    it("refuses a photo of another product and saves nothing", async () => {
      const { data } = await api.post<{ product: { id: string } }>(
        "/admin/products",
        productBody(shop, { title: "Siwa sofa", handle: "siwa-sofa" }),
        shop.admin,
      );
      const { data: other } = await api.get<{ product: { images: Image[] } }>(
        `/admin/products/${data.product.id}?fields=id,*images`,
        shop.admin,
      );
      const stranger = (other.product.images[0] as Image).id;
      const own = (images[first] as Image).id;

      expect(
        await refusal(
          save([
            { image_id: own, alt_en: "Front", alt_ar: "أمام" },
            { image_id: stranger, alt_en: "Side", alt_ar: "جانب" },
          ]),
        ),
      ).toEqual({ status: 400, message: `Not a photo of this product: ${stranger}` });
      expect((await read())[first]?.metadata ?? {}).toEqual({});
    });

    it.each([
      [[], "Value for field '' too small, expected at least: '1'"],
      [
        [{ image_id: "img_1", alt_en: "x".repeat(301), alt_ar: "" }],
        "Value for field '0, alt_en' too big, expected at most: '300'",
      ],
      [[{ image_id: "img_1", alt_en: "Front" }], "Field '0, alt_ar' is required"],
    ])("refuses %j", async (body, message) => {
      expect(await refusal(save(body))).toEqual({
        status: 400,
        message: `Invalid request: ${message}`,
      });
    });

    it("answers 404 for a product that does not exist", async () => {
      productId = "prod_missing";
      const body = [{ image_id: "img_1", alt_en: "Front", alt_ar: "أمام" }];
      expect((await refusal(save(body))).status).toBe(404);
    });

    it("refuses a request without the owner's session", async () => {
      expect(await statusOf(api.post(path(), []))).toBe(401);
    });
  },
});
