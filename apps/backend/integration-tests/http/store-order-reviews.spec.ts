import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { signInCustomer } from "../accounts";
import {
  addStocked,
  type HttpClient,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  refusedWith,
  setFees,
  type Shop,
  single,
  statusOf,
  type StockedProductAnswer,
} from "../helpers";
import { freshAddress } from "../mailpit";

// T138, US9, FR-041, FR-042, contracts/store-api.md "Orders", data-model.md D15 (Adel's pick A,
// 24 Dec 2026): "Write a review" on a delivered order's page, one review of each of its pieces,
// waiting for the team; the page then shows the piece as reviewed. An order not delivered, a piece
// not in it, a second review of a piece and a wrong key are refused; the account's order page
// does the same for its orders.
jest.setTimeout(300_000);

interface Line {
  productId: string;
  review: "can_write" | "written" | null;
}
interface Page {
  status: string;
  lines: Line[];
}
interface AdminReview {
  id: string;
  display_name: string;
  body: string;
  locale: string;
  status: string;
  product: { id: string };
  order: { id: string };
}

const BODY = "Beautifully made, and the linen is soft.";

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let armchair: StockedProductAnswer;
    let throwPiece: StockedProductAnswer;
    let placed: PlacedAnswer;

    const deliver = (orderId: string) =>
      api.post(`/admin/orders/${orderId}/mark-delivered`, {}, shop.admin);
    const write = (
      body: Record<string, unknown>,
      { orderId, pageKey }: PlacedAnswer = placed,
      locale?: string,
    ) =>
      api.post<Page>(`/store/order-pages/${orderId}/${pageKey}/reviews`, body, shop.store(locale));
    const review = (changes: Record<string, unknown> = {}) => ({
      product_id: armchair.productId,
      display_name: "Mona H.",
      body: BODY,
      locale: "en",
      ...changes,
    });
    const reviewsOf = async (orderId: string) =>
      (await api.get<{ reviews: AdminReview[] }>("/admin/reviews", shop.admin)).data.reviews.filter(
        (r) => r.order.id === orderId,
      );
    const reviewOf = (page: Page, productId: string) =>
      page.lines.find((line) => line.productId === productId)?.review;

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      armchair = await addStocked(api, shop, "Aswan armchair", { stock: 3, backorder: false });
      throwPiece = await addStocked(api, shop, "Akhmim throw", { stock: 3, backorder: false });
      placed = await placeLines(api, shop, [
        { variantId: armchair.variantId },
        { variantId: throwPiece.variantId },
      ]);
    });

    it("a placed order's pieces can't be reviewed yet; once delivered each can", async () => {
      const before = (await orderPage(api, shop, placed)) as unknown as Page;
      await deliver(placed.orderId);
      const after = (await orderPage(api, shop, placed)) as unknown as Page;

      expect(before.lines.map((line) => line.review)).toEqual([null, null]);
      expect(after.lines.map((line) => line.review)).toEqual(["can_write", "can_write"]);
    });

    it("writes a waiting review, trimmed, linked to the piece and the order; the piece shows as reviewed", async () => {
      await deliver(placed.orderId);

      const { status, data } = await write(
        review({ display_name: "  منى ح.  ", body: `  ${BODY}  `, locale: "ar" }),
      );

      expect(status).toBe(201);
      expect(data.status).toBe("delivered");
      expect(reviewOf(data, armchair.productId)).toBe("written");
      expect(reviewOf(data, throwPiece.productId)).toBe("can_write");
      expect(await reviewsOf(placed.orderId)).toEqual([
        expect.objectContaining({
          display_name: "منى ح.",
          body: BODY,
          locale: "ar",
          status: "waiting",
          product: expect.objectContaining({ id: armchair.productId }),
        }),
      ]);
      // The page read again shows it too.
      const page = (await orderPage(api, shop, placed)) as unknown as Page;
      expect(reviewOf(page, armchair.productId)).toBe("written");
    });

    it("each piece once: a second review of it is already_reviewed, the other piece still can", async () => {
      await deliver(placed.orderId);
      await write(review());

      const again = await refusedWith(write(review({ body: "Another review of the armchair." })));
      const other = await write(review({ product_id: throwPiece.productId }));

      expect([again.status, again.data.code]).toEqual([409, "already_reviewed"]);
      expect(other.status).toBe(201);
      expect(other.data.lines.map((line) => line.review)).toEqual(["written", "written"]);
      expect(await reviewsOf(placed.orderId)).toHaveLength(2);
    });

    it("two reviews of one piece at once make one", async () => {
      await deliver(placed.orderId);

      const answers = await Promise.all([
        statusOf(write(review())),
        statusOf(write(review({ body: "The same armchair, sent twice." }))),
      ]);

      expect(answers.sort()).toEqual([201, 409]);
      expect(await reviewsOf(placed.orderId)).toHaveLength(1);
    });

    it("refuses an order not delivered, or cancelled, as not_delivered", async () => {
      const placedOnly = await refusedWith(write(review()));
      await api.post(`/admin/orders/${placed.orderId}/cancel`, {}, shop.admin);
      const cancelled = await refusedWith(write(review()));

      expect([placedOnly.status, placedOnly.data.code]).toEqual([409, "not_delivered"]);
      expect([cancelled.status, cancelled.data.code]).toEqual([409, "not_delivered"]);
      expect(await reviewsOf(placed.orderId)).toEqual([]);
    });

    it("refuses a piece that is not in the order as not_in_order", async () => {
      await deliver(placed.orderId);
      const elsewhere = await addStocked(api, shop, "Nile sofa", { stock: 1, backorder: false });

      const refused = await refusedWith(write(review({ product_id: elsewhere.productId })));

      expect([refused.status, refused.data.code]).toEqual([400, "not_in_order"]);
      expect(await reviewsOf(placed.orderId)).toEqual([]);
    });

    it("refuses a wrong key or an unknown order as not_found", async () => {
      await deliver(placed.orderId);

      const wrongKey = await refusedWith(write(review(), { ...placed, pageKey: "x".repeat(43) }));
      const unknown = await refusedWith(
        write(review(), { ...placed, orderId: "order_01UNKNOWN0000000000000000" }),
      );

      expect([wrongKey.status, wrongKey.data.code]).toEqual([404, "not_found"]);
      expect([unknown.status, unknown.data.code]).toEqual([404, "not_found"]);
      expect(await reviewsOf(placed.orderId)).toEqual([]);
    });

    it.each([
      [{ display_name: "   " }, "display_name"],
      [{ display_name: "x".repeat(61) }, "display_name"],
      [{ body: "  Too short " }, "body"],
      [{ body: "x".repeat(2_001) }, "body"],
    ])("refuses %j as %s", async (changes, code) => {
      await deliver(placed.orderId);
      const refused = await refusedWith(write(review(changes)));
      expect([refused.status, refused.data.code]).toEqual([400, code]);
    });

    it("takes a name of 60 and a review of 2,000 characters", async () => {
      await deliver(placed.orderId);
      const { status } = await write(
        review({ display_name: "n".repeat(60), body: "b".repeat(2_000) }),
      );
      expect(status).toBe(201);
    });

    it.each([
      [{ locale: "fr" }],
      [{ locale: undefined }],
      [{ product_id: undefined }],
      [{ body: 5 }],
    ])("refuses %j as invalid", async (changes) => {
      await deliver(placed.orderId);
      const refused = await refusedWith(write(review(changes)));
      expect([refused.status, refused.data.code]).toEqual([400, "invalid"]);
    });

    describe("on the account's order page", () => {
      const writeAsAccount = (
        orderId: string,
        token: { store: () => object },
        body: Record<string, unknown>,
      ) => api.post<Page>(`/store/customers/me/orders/${orderId}/reviews`, body, token.store());

      it("writes a review of the account's delivered order, as the order's page does", async () => {
        const email = freshAddress("mona");
        const me = await signInCustomer(api, shop, email);
        const mine = await placeLines(api, shop, [{ variantId: armchair.variantId }], { email });
        await deliver(mine.orderId);

        const { status, data } = await writeAsAccount(mine.orderId, me, review());

        expect(status).toBe(201);
        expect(single(data.lines).review).toBe("written");
        expect(await reviewsOf(mine.orderId)).toHaveLength(1);
      });

      it("refuses another's order as not_found, and asks to sign in", async () => {
        const me = await signInCustomer(api, shop, freshAddress("mona"));
        await deliver(placed.orderId);

        const others = await refusedWith(writeAsAccount(placed.orderId, me, review()));

        expect([others.status, others.data.code]).toEqual([404, "not_found"]);
        expect(
          await statusOf(
            api.post(
              `/store/customers/me/orders/${placed.orderId}/reviews`,
              review(),
              shop.store(),
            ),
          ),
        ).toBe(401);
        expect(await reviewsOf(placed.orderId)).toEqual([]);
      });
    });
  },
});
