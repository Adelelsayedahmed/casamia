import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { dayMonthYear, loadTexts } from "../../src/emails/format";
import { egyptDay } from "../../src/lib/egypt-days";
import { daysAfter } from "../../src/lib/return-rules";
import { resendFailedEmails } from "../../src/lib/send-email";
import {
  addPriced,
  askReturn,
  changeReturn,
  deliver,
  type HttpClient,
  openShop,
  orderPage,
  orderPanel,
  OWNER_ENV,
  type PanelAnswer,
  type PlacedAnswer,
  placeLines,
  type ReturnBody,
  seenToSettle,
  setFees,
  type Shop,
} from "../helpers";
import { emailsTo, freshAddress } from "../mailpit";
import { useGate } from "../smtp-gate";

// Feature 005 T103, US6, contracts/emails.md, FR-037, FR-040: a return asked for is told to the team;
// its answer to the customer, in the checkout's language; its pieces back, to the team while there is
// money to send; and the refund to the customer. One that failed is sent again while it is still so.
jest.setTimeout(300_000);

const gate = useGate(1037);
const TEMPLATES = ["return-new", "return-accepted", "return-declined", "return-received", "refund"];

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let cushion: { variantId: string };
    let customer: string;
    let order: PlacedAnswer;

    /** The kinds of email sent about the order's returns, oldest first. */
    const notices = async (status = "success") =>
      (
        await getContainer()
          .resolve(Modules.NOTIFICATION)
          .listNotifications(
            { ...{ resource_id: order.orderId, status }, template: TEMPLATES },
            { order: { created_at: "ASC" } },
          )
      ).map(({ template }) => template);
    /** Waits up to 20 s for these emails about the order, and no other. */
    const until = async (expected: string[], status = "success") => {
      const end = Date.now() + 20_000;
      while ((await notices(status)).length < expected.length && Date.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      expect(await notices(status)).toEqual(expected);
    };
    const newest = async (to: string, subject: string) =>
      (await emailsTo(to)).find((email) => email.Subject.includes(subject));

    /** Placed by a new customer, delivered and paid in cash: 3 cushions at 1,200. */
    async function delivered(locale: "en" | "ar" = "en") {
      customer = freshAddress("nadia");
      const lines = [{ variantId: cushion.variantId, quantity: 3 }];
      order = await placeLines(api, shop, lines, { email: customer, locale });
      await deliver(api, shop, order.orderId);
    }
    /** So many of them, as the customer's page asks. */
    async function asked(
      quantity: number,
      more: Partial<ReturnBody> & { reason?: ReturnBody["items"][number]["reason"] } = {},
    ): Promise<string> {
      const { reason = "changed_mind", ...body } = more;
      const [line] = (await orderPage(api, shop, order)).lines;
      const items = [{ lineId: (line as { id: string }).id, quantity, reason }];
      const { data } = await askReturn(api, shop, order, { backBy: "collected", ...body, items });
      return (data.returns.requests.at(-1) as { id: string }).id;
    }
    const change = (id: string, ...change: [Parameters<typeof changeReturn>[3], object?]) =>
      changeReturn(api, shop.admin, id, ...change);
    async function back(id: string) {
      const { returns } = await orderPanel(api, shop, order.orderId);
      const { items } = returns.find((one) => one.id === id) as PanelAnswer["returns"][number];
      return change(id, "receive", {
        items: items.map(({ lineId }) => ({ lineId, condition: "good", sellAgain: true })),
      });
    }

    beforeEach(async () => {
      gate.open = true;
      await loadTexts();
      shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 300 });
      cushion = await addPriced(api, shop, "Siwa cushion", 1_200);
    });

    it("tells the team, the customer, the team and the customer, as it goes on", async () => {
      await delivered();
      const number = String(order.number);
      const id = await asked(2, { explanation: "Too big for the sofa" });
      await until(["return-new"]);
      const request = await newest(OWNER_ENV.ADMIN_EMAIL, `Return request for order ${number}`);
      expect(request?.Text).toContain("2 × Siwa cushion, 220 cm: changed their mind");
      expect(request?.Text).toContain("Too big for the sofa");
      expect(request?.Text).toContain("EGP 2,100");
      expect(request?.HTML).toContain(`/app/orders/${order.orderId}`);

      await change(id, "accept");
      await until(["return-new", "return-accepted"]);
      const accepted = await newest(customer, `Your return for order ${number} is accepted`);
      expect(accepted?.Text).toContain("agree on a day to collect these pieces");
      expect(accepted?.Text).toContain("EGP 300");
      expect(accepted?.Text).toContain("EGP 2,100");
      expect(accepted?.HTML).toContain(`/en/orders/${order.orderId}/${order.pageKey}`);

      await back(id);
      await until(["return-new", "return-accepted", "return-received"]);
      const received = await newest(OWNER_ENV.ADMIN_EMAIL, `Return to refund: order ${number}`);
      expect(received?.Text).toContain(dayMonthYear(daysAfter(egyptDay(new Date()), 7), "en"));

      // Paid in cash, so the Owner sends it by bank transfer and says so.
      const seen = await seenToSettle(api, shop, order.orderId);
      const { data } = await change(id, "settle", { amount: 2_100, seen });
      const [refund] = data.money.refunds as { id: string }[];
      await api.post(
        `/admin/orders/${order.orderId}/refunds/${(refund as { id: string }).id}/sent`,
        {},
        shop.admin,
      );
      await until(["return-new", "return-accepted", "return-received", "refund"]);
      const refunded = await newest(customer, number);
      expect(refunded?.Text).toContain(
        `We sent EGP 2,100 back to you for the pieces you returned from your order ${number}.`,
      );
    });

    it("tells the customer the team's reason, in Arabic when they checked out in it", async () => {
      await delivered("ar");
      const id = await asked(1, { reason: "faulty" });
      await change(id, "decline", { answer: "الصور توضح استعمالًا وليس عيبًا" });
      await until(["return-new", "return-declined"]);
      const [email] = await emailsTo(customer);
      expect(email?.Subject).toBe(`بخصوص طلب الإرجاع من طلبك رقم ${String(order.number)}`);
      expect(email?.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(email?.Text).toContain("الصور توضح استعمالًا وليس عيبًا");
    });

    it("tells only the customer of one the team started, and nobody when nothing is owed", async () => {
      await delivered();
      const { returnable } = await orderPanel(api, shop, order.orderId);
      const { lineId } = returnable[0] as { lineId: string };
      await setFees(api, shop, { "eg-alx": 5_000 });
      const { data } = await api.post<PanelAnswer>(
        `/admin/orders/${order.orderId}/returns`,
        { items: [{ lineId, quantity: 1, reason: "changed_mind" }], backBy: "collected" },
        shop.admin,
      );
      const { id, offered } = data.returns[0] as { id: string; offered: number };
      expect(offered).toBe(0);
      await until(["return-accepted"]);
      await back(id);
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      await until(["return-accepted"]);
    });

    it("sends one that failed once SMTP is back, but not one that is no longer so", async () => {
      await delivered();
      gate.open = false;
      const id = await asked(1);
      await until(["return-new"], "failure");
      await change(id, "accept");
      await until(["return-new", "return-accepted"], "failure");
      gate.open = true;
      // Answered already, so the team needs no word of the request.
      await resendFailedEmails(getContainer());
      await until(["return-accepted"]);
      expect(
        await newest(customer, `Your return for order ${String(order.number)} is accepted`),
      ).toBeDefined();
    });
  },
});
