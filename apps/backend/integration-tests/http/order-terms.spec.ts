import {
  linksIn,
  type Page,
  type PagePart,
  PAGES_WRITTEN,
  pagePaths,
  pageParts,
  startValues,
} from "@casamia/site-content";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { ORDER_TERMS } from "../../src/lib/order-terms";
import { contentService } from "../../src/workflows/site-content";
import { hire } from "../accounts";
import {
  addStocked,
  cartPayment,
  type HttpClient,
  openShop,
  placeBag,
  placeOnline,
  readyBag,
  refusedWith,
  setFees,
  type Shop,
  statusOf,
} from "../helpers";
import { usePaymob } from "../paymob";
import { useShopSite } from "../shop-site";

// Feature 006 T020, US2, FR-012, data-model.md D45 and D46, contracts/pages.md "The order's terms":
// an order keeps which wording of the terms and the returns policy it was placed under, and the team
// can read those words after the page has changed.
jest.setTimeout(300_000);

const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    useShopSite(["/en/help/returns"]);
    let shop: Shop;
    let sofa: string;

    const TOTAL = 69_500;
    const today = () => egyptDay(new Date());
    const place = async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      return (await placeBag(api, shop, cartId, TOTAL)).data.orderId;
    };
    interface Agreed {
      part: string;
      id: string;
      day: string;
    }
    const noted = async (orderId: string) =>
      (await getContainer().resolve(Modules.ORDER).retrieveOrder(orderId)).metadata?.terms;
    const agreed = async (orderId: string, as = shop.admin) =>
      (await api.get<{ agreedTo: Agreed[] }>(`/admin/orders/${orderId}/casamia`, as)).data.agreedTo;
    const kept = () =>
      contentService(getContainer()).listSiteContentVersions(
        {},
        { order: { part: "ASC", version: "ASC" } },
      );
    const words = (id: string, as = shop.admin) =>
      api.get<Page & { day: string }>(`/admin/site-content/versions/${id}`, as);
    /** The words of the terms, then of the returns policy, the order was placed under. */
    const wordsOf = async (orderId: string) =>
      Promise.all((await agreed(orderId)).map(async ({ id }) => (await words(id)).data));
    const starting = (part: PagePart) => ({ ...startValues[part], day: PAGES_WRITTEN });
    /** The owner changes a page: its first part now says this. */
    const change = async (part: PagePart, text: string, version: number): Promise<Page> => {
      const [first, ...others] = startValues[part].parts as [Page["parts"][number]];
      const value = {
        ...startValues[part],
        parts: [{ ...first, text: { en: text, ar: "نص" } }, ...others],
      };
      await api.post(`/admin/site-content/${part}`, { value, version }, shop.admin);
      return value;
    };

    beforeEach(async () => {
      await paymob.settings({ outage: false });
      await fetch(`${paymob.url}/__test/reset`, { method: "POST" });
      shop = await openShop(getContainer(), api);
      ({ variantId: sofa } = await addStocked(api, shop, "Nile sofa", {
        stock: 0,
        backorder: true,
      }));
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("notes the starting words on an order, and keeps them once for every order", async () => {
      expect(await kept()).toEqual([]);
      const first = await place();
      const second = await place();
      const rows = await kept();
      expect(rows.map(({ part }) => part)).toEqual([...ORDER_TERMS].sort());
      const agreement = ORDER_TERMS.map((part) => {
        const row = rows.find((one) => one.part === part);
        expect(row).toMatchObject({ version: 0, day: PAGES_WRITTEN });
        return { part, id: row?.id, day: PAGES_WRITTEN };
      });
      for (const orderId of [first, second]) {
        expect(await noted(orderId)).toEqual(
          Object.fromEntries(agreement.map(({ part, id }) => [part, id])),
        );
        expect(await agreed(orderId)).toEqual(agreement);
      }
      expect(await wordsOf(first)).toEqual(ORDER_TERMS.map(starting));
    });

    it("keeps the words of each page the terms say are part of them", () => {
      const links = startValues.page_terms.parts.flatMap(({ text }) => linksIn(text.en));
      // Payment says how to pay, and Privacy is no term of an order.
      const others: PagePart[] = ["page_payment", "page_privacy"];
      const named = pageParts.filter((part) => links.includes(pagePaths[part]));
      expect(["page_terms", ...named.filter((part) => !others.includes(part))].sort()).toEqual(
        [...ORDER_TERMS].sort(),
      );
    });

    it("gives each of two first orders placed at the same moment its words", async () => {
      const bags = [await readyBag(api, shop, sofa), await readyBag(api, shop, sofa)];
      const placed = await Promise.all(
        bags.map(async ({ cartId }) => (await placeBag(api, shop, cartId, TOTAL)).data.orderId),
      );
      for (const orderId of placed) {
        expect(await wordsOf(orderId)).toEqual(ORDER_TERMS.map(starting));
      }
      // The next order finds them kept.
      const before = (await kept()).length;
      await place();
      expect(await kept()).toHaveLength(before);
    });

    it("shows the words of that day after the owner changed the page", async () => {
      const before = await place();
      const terms = await change("page_terms", "New terms.", 0);
      const after = await place();
      await change("page_terms", "Newer terms.", 1);
      expect(await wordsOf(before)).toEqual(ORDER_TERMS.map(starting));
      expect(await wordsOf(after)).toEqual([
        { ...terms, day: today() },
        ...ORDER_TERMS.slice(1).map(starting),
      ]);
      // The other pages did not change: both orders have the same.
      expect((await agreed(after)).slice(1)).toEqual((await agreed(before)).slice(1));
    });

    it("keeps the words the site starts with anew when the code changed them", async () => {
      const old = { ...startValues.page_terms, title: { en: "Old terms", ar: "شروط قديمة" } };
      const { id } = await contentService(getContainer()).createSiteContentVersions({
        part: "page_terms",
        version: 0,
        day: PAGES_WRITTEN,
        value: old,
      });
      const orderId = await place();
      expect((await agreed(orderId))[0]?.id).not.toBe(id);
      expect((await wordsOf(orderId))[0]).toEqual(starting("page_terms"));
      expect((await words(id)).data.title).toEqual(old.title);
    });

    it("notes on an order paid online what the page said when the button was pressed", async () => {
      const { cartId } = await readyBag(api, shop, sofa);
      const { paymobUrl } = (await placeOnline(api, shop, cartId, TOTAL)).data;
      await change("page_returns", "Changed while they paid.", 0);
      await paymob.pay(api, paymobUrl);
      const { orderId } = (await cartPayment(api, shop, cartId)) as { orderId: string };
      expect(await wordsOf(orderId)).toEqual(ORDER_TERMS.map(starting));
    });

    it("says nothing of an order from before this was noted, or whose words are gone", async () => {
      const orderId = await place();
      // Medusa takes a key away for an empty value.
      await getContainer()
        .resolve(Modules.ORDER)
        .updateOrders(orderId, { metadata: { terms: "" } });
      expect(await noted(orderId)).toBeUndefined();
      expect(await agreed(orderId)).toBeNull();
      const other = await place();
      await contentService(getContainer()).deleteSiteContentVersions(
        (await kept()).map(({ id }) => id),
      );
      expect(await agreed(other)).toBeNull();
    });

    it("gives the words to the Owner and Sales, not to the Workshop, and by no other id", async () => {
      const orderId = await place();
      const sales = (await hire(api, shop, "sales")).as;
      const workshop = (await hire(api, shop, "workshop")).as;
      const [terms] = await agreed(orderId, sales);
      const { id } = terms as Agreed;
      expect((await words(id, sales)).data).toEqual(starting("page_terms"));
      expect(await statusOf(words(id, workshop))).toBe(403);
      expect(await refusedWith(words("contv_none"))).toMatchObject({
        status: 404,
        data: { code: "not_found", message: "No order was placed under these words" },
      });
    });
  },
});
