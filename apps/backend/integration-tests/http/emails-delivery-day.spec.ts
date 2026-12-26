import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { egyptDay } from "../../src/lib/egypt-days";
import { resendFailedEmails } from "../../src/lib/send-email";
import { longDay } from "../../src/emails/slot";
import { loadTexts } from "../../src/emails/format";
import {
  addMade,
  addStocked,
  deliver,
  type HttpClient,
  moveOrder,
  openShop,
  orderPage,
  type PlacedAnswer,
  placeLines,
  planDelivery,
  setFees,
  type Shop,
} from "../helpers";
import { emailsTo, freshAddress } from "../mailpit";
import { useGate } from "../smtp-gate";

// Feature 005 T055, US2, contracts/emails.md "Delivery day", FR-012: one email for each new day or new
// hours, none for the note or a removal; "Ready" with a day already set says both; one that failed is
// sent again while the day still stands.
jest.setTimeout(300_000);

const gate = useGate(1036);
const day = (offset: number) => egyptDay(new Date(Date.now() + offset * 86_400_000));

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer, dbConnection }) => {
    const api = runnerApi as HttpClient;
    const sql = (query: string) =>
      (dbConnection as { raw: (q: string) => Promise<unknown> }).raw(query);
    let shop: Shop;
    let customer: string;
    let order: PlacedAnswer;

    const plan = (body: object) => planDelivery(api, shop.admin, order.orderId, body);
    /** The subjects sent to the customer but "Order placed", oldest first. */
    const subjects = async () =>
      (await emailsTo(customer))
        .map((email) => email.Subject)
        .filter((subject) => !subject.includes("is placed"))
        .toReversed();
    const kept = async (status: string) =>
      (
        await getContainer()
          .resolve(Modules.NOTIFICATION)
          .listNotifications({
            ...{ resource_id: order.orderId, status },
            template: ["order-placed", "new-order", "delivery-day", "order-ready"],
          })
      ).length;
    /** Waits up to 20 s until this many emails about the order have this status. */
    const until = async (count: number, status = "success") => {
      const end = Date.now() + 20_000;
      while ((await kept(status)) < count && Date.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      expect(await kept(status)).toBe(count);
    };

    beforeEach(async () => {
      gate.open = true;
      await loadTexts();
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      customer = freshAddress("karim");
      const cushion = await addStocked(api, shop, "Siwa cushion", { stock: 5, backorder: false });
      order = await placeLines(api, shop, [{ variantId: cushion.variantId }], { email: customer });
      // "Order placed" and "New order".
      await until(2);
    });

    it("sends one for a new day and one for changed hours, none for the note or a removal", async () => {
      const first = longDay(day(3), "en");
      await plan({ day: day(3), from: "10:00", to: "14:00" });
      await until(3);
      await plan({ day: day(3), from: "10:00", to: "14:00", note: "Third floor, no lift" });
      await plan({ day: day(3), from: "12:00", to: "16:00", note: "Third floor, no lift" });
      await until(4);
      await plan({ day: null });
      // Set again after it was removed: a day of its own, not a change.
      await plan({ day: day(5) });
      await until(5);
      const number = String(order.number);
      expect(await subjects()).toEqual([
        `Your order ${number} comes on ${first}`,
        `Your delivery day has changed: order ${number} comes on ${first}`,
        `Your order ${number} comes on ${longDay(day(5), "en")}`,
      ]);
      const [, changed] = (await emailsTo(customer))
        .filter((email) => email.Subject.includes("comes on"))
        .toReversed();
      expect(changed?.Text).toContain("Between 12 pm and 4 pm");
      expect(changed?.Text).toContain("Fawzy Moaz Street");
      expect(changed?.Text).not.toContain("Third floor");
    });

    it("tells one day once, however often it was set while SMTP was down", async () => {
      const sent = (offset: number) => longDay(day(offset), "en");
      const number = String(order.number);
      gate.open = false;
      for (const next of [day(3), null, day(3), day(4), day(3)]) await plan({ day: next });
      await until(4, "failure");
      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(await subjects()).toEqual([`Your order ${number} comes on ${sent(3)}`]);
      // Moved and moved back before the next try: they know already.
      gate.open = false;
      await plan({ day: day(5) });
      await until(4, "failure");
      gate.open = true;
      await plan({ day: day(3) });
      expect(await resendFailedEmails(getContainer())).toBe(0);
      await plan({ day: day(6) });
      await until(4);
      expect(await subjects()).toEqual([
        `Your order ${number} comes on ${sent(3)}`,
        `Your delivery day has changed: order ${number} comes on ${sent(6)}`,
      ]);
    });

    it("never tells of a day that has passed: not late, not in “Ready”, not on the page", async () => {
      gate.open = false;
      await plan({ day: day(0) });
      await until(1, "failure");
      const yesterday = day(-1);
      await sql(`update order_progress set delivery_day = '${yesterday}'`);
      await sql(`update team_change set "to" = '${yesterday}' where action = 'delivery_day'`);
      gate.open = true;
      expect(await resendFailedEmails(getContainer())).toBe(0);
      await moveOrder(api, shop.admin, order.orderId, ["placed", "ready"]);
      await until(3);
      const [ready] = await emailsTo(customer);
      expect(ready?.Subject).toBe(`Your order ${String(order.number)} is ready`);
      expect(ready?.Text).not.toContain(longDay(yesterday, "en"));
      expect(ready?.Text).toContain("call you to agree");
      expect((await orderPage(api, shop, order)).delivery).toBeNull();
    });

    it("says both in “Ready” when the day is already set", async () => {
      await plan({ day: day(3), from: "10:00", to: "14:00" });
      await until(3);
      await moveOrder(api, shop.admin, order.orderId, ["placed", "ready"]);
      await until(4);
      const ready = (await emailsTo(customer)).find((email) => email.Subject.endsWith("is ready"));
      expect(ready?.Text).toContain(longDay(day(3), "en"));
      expect(ready?.Text).toContain("Between 10 am and 2 pm");
      expect(ready?.Text).not.toContain("call you to agree");
    });

    it("is in the checkout's language", async () => {
      const sofa = await addMade(api, shop, "Nile sofa", 68_000);
      customer = freshAddress("nadia");
      order = await placeLines(api, shop, [sofa], { email: customer, locale: "ar" });
      await until(2);
      await plan({ day: day(3) });
      await until(3);
      const [email] = await emailsTo(customer);
      expect(email?.Subject).toBe(
        `طلبك رقم ${String(order.number)} يصلك يوم ${longDay(day(3), "ar")}`,
      );
      expect(email?.HTML).toMatch(/<html lang="ar" dir="rtl"/);
    });

    it("sends one that failed once SMTP is back, but not a day that changed or an order that ended", async () => {
      gate.open = false;
      await plan({ day: day(3) });
      await until(1, "failure");
      await plan({ day: day(4) });
      await until(2, "failure");
      gate.open = true;
      // Only the day that stands; they never heard of the first, so to them it hasn't changed.
      expect(await resendFailedEmails(getContainer())).toBe(1);
      expect(await subjects()).toEqual([
        `Your order ${String(order.number)} comes on ${longDay(day(4), "en")}`,
      ]);

      gate.open = false;
      await plan({ day: day(6) });
      await until(2, "failure");
      gate.open = true;
      await deliver(api, shop, order.orderId);
      await resendFailedEmails(getContainer());
      expect((await subjects()).some((subject) => subject.includes(longDay(day(6), "en")))).toBe(
        false,
      );
    });
  },
});
