import { sellerStart } from "@casamia/site-content";
import { beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import resendFailedEmailsJob from "../../src/jobs/resend-failed-emails";
import { pageKeyFor } from "../../src/lib/order-key";
import { resendFailedEmails, sendOrderPlaced, sendSignInLink } from "../../src/lib/send-email";
import {
  addCode,
  addOffer,
  addStocked,
  applyCode,
  cartPayment,
  type HttpClient,
  openShop,
  OWNER_ENV,
  placeBag,
  placeOnline,
  readyBag,
  setFees,
  type Shop,
  until,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmails } from "../mailpit";
import { usePaymob } from "../paymob";
import { useGate } from "../smtp-gate";

// T044: the emails of a placed order (contracts/emails.md, research R9, FR-027, FR-028, D24).
jest.setTimeout(300_000);

// The backend sends through a gate in front of Mailpit, which a test closes to make SMTP refuse
// the emails and opens again for the retry job.
const gate = useGate(1027);
const paymob = usePaymob();

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let variantId: string;

    /** An order placed by `email` in `locale`, and its id. */
    const order = async (email: string, locale: "en" | "ar" = "en") => {
      const { cartId } = await readyBag(api, shop, variantId, { email });
      return (await placeBag(api, shop, cartId, 69_500, locale)).data;
    };
    const notificationsOf = async (orderId: string) =>
      getContainer()
        .resolve(Modules.NOTIFICATION)
        .listNotifications(
          { resource_id: orderId },
          { select: ["id", "to", "template", "status", "idempotency_key", "created_at"] },
        ) as unknown as Promise<
        { id: string; template: string; status: string; idempotency_key: string }[]
      >;
    /** Waits until both of the order's emails have the status. */
    const settled = async (orderId: string, status: string) => {
      const until = Date.now() + 20_000;
      for (;;) {
        const found = await notificationsOf(orderId);
        if ((found.length === 2 && found.every((n) => n.status === status)) || Date.now() > until) {
          return found;
        }
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };
    /** The emails to `address` about this order. */
    const about = async (address: string, orderId: string, wait = true): Promise<Email[]> => {
      const until = Date.now() + (wait ? 20_000 : 0);
      for (;;) {
        const found = (await emailsTo(address)).filter((email) => email.HTML.includes(orderId));
        if (found.length > 0 || Date.now() >= until) return found;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    };

    beforeEach(async () => {
      gate.open = true;
      shop = await openShop(getContainer(), api);
      variantId = (await addStocked(api, shop, "Nile sofa", { stock: 0, backorder: true }))
        .variantId;
      await setFees(api, shop, { "eg-alx": 1_500 });
    });

    it("emails the customer in the checkout's language, and the team at the panel's address", async () => {
      const team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      const customer = freshAddress("mona");
      const placed = await order(customer, "ar");

      const [mine] = await waitForEmails(customer);
      expect(mine?.Subject).toBe(`تم تسجيل طلبك رقم ${String(placed.number)}`);
      expect(mine?.HTML).toMatch(/<html lang="ar" dir="rtl"/);
      expect(mine?.HTML).toContain(
        `href="http://localhost:3000/ar/orders/${placed.orderId}/${pageKeyFor(placed.orderId, "test-only-cookie-secret")}"`,
      );
      expect(mine?.HTML).toContain("69,500 ج.م");
      expect(mine?.Text).toContain("شامل ضريبة القيمة المضافة 8,535 ج.م (14%)");

      const [theirs] = await waitForEmails(team);
      expect(theirs?.Subject).toBe(`New order ${String(placed.number)}: EGP 69,500`);
      expect(theirs?.Text).toContain("+20 10 1234 5678");
      expect(theirs?.Text).toMatch(/Language\s+Arabic/);
      expect(theirs?.HTML).toContain(`href="http://localhost:9000/app/orders/${placed.orderId}"`);
    });

    // Feature 006, FR-011: good-to-know.unit.spec.tsx has the words.
    it("ends the customer's with what is good to know, and the seller as the owner entered it", async () => {
      const seller = {
        ...sellerStart,
        name: { en: "Casamia Furniture", ar: "كازاميا للأثاث" },
        tax: "111-222-333",
      };
      await api.post("/admin/site-content/seller", { value: seller, version: 0 }, shop.admin);
      const customer = freshAddress("mona");
      await order(customer);
      const [mine] = await waitForEmails(customer);
      expect(mine?.Text).toContain("Your order is made for you");
      expect(mine?.HTML).toContain('href="http://localhost:3000/en/help/warranty"');
      expect(mine?.Text).toMatch(/the seller\s+Name Casamia Furniture\s+Tax card 111-222-333/i);
    });

    it("tells the customer and the team of a coupon code and a fee an offer waived", async () => {
      const team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      await addCode(api, shop, "SHOWROOM10");
      await addOffer(api, shop, { name: "Alexandria delivers free", governorates: ["eg-alx"] });
      const customer = freshAddress("mona");
      const { cartId } = await readyBag(api, shop, variantId, { email: customer });
      const { total } = (await applyCode(api, shop, cartId, "SHOWROOM10")).data;
      expect(total).toBe(61_200);
      await placeBag(api, shop, cartId, total);

      const [mine] = await waitForEmails(customer);
      expect(mine?.Text).toMatch(/Code SHOWROOM10\s+− EGP 6,800/);
      expect(mine?.HTML).toContain("<s>EGP 1,500</s>");
      expect(mine?.Text).toMatch(/Total\s+EGP 61,200/);
      const [theirs] = await waitForEmails(team);
      expect(theirs?.Subject).toMatch(/: EGP 61,200$/);
      expect(theirs?.Text).toMatch(/Coupon code\s+SHOWROOM10: − EGP 6,800/);
      expect(theirs?.Text).toMatch(
        /Delivery\s+Alexandria: Free \(EGP 1,500 waived, “Alexandria delivers free”\)/,
      );
    });

    // T021 (feature 004): an order paid online sends its two emails once, on Paymob's notice, each
    // saying it is paid online; the same notice again sends nothing more.
    it("sends an order paid online its two emails once, saying it is paid", async () => {
      const team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      const customer = freshAddress("mona");
      const { cartId } = await readyBag(api, shop, variantId, { email: customer });
      const { paymobUrl } = (await placeOnline(api, shop, cartId, 69_500, "ar")).data;
      const sent = await paymob.pay(api, paymobUrl);
      const placed = await cartPayment(api, shop, cartId);
      if (placed.state !== "placed") throw new Error(`Expected placed, got ${placed.state}`);
      await paymob.send(api, sent);
      await paymob.send(api, sent);

      const [mine] = await waitForEmails(customer);
      expect(mine?.Subject).toBe(`تم تسجيل طلبك رقم ${String(placed.number)}`);
      expect(mine?.Text).toContain(
        `تم تسجيل طلبك رقم ${String(placed.number)}، وهو مدفوع بالكامل.`,
      );
      expect(mine?.Text).toContain("مدفوع أونلاين · 69,500 ج.م · بطاقة تنتهي بـ 4242");
      expect(mine?.Text).not.toContain("الدفع عند الاستلام");
      const [theirs] = await waitForEmails(team);
      expect(theirs?.Text).toMatch(/Total\s+EGP 69,500, paid online/);
      expect((await settled(placed.orderId, "success")).map((n) => n.template).sort()).toEqual([
        "new-order",
        "order-placed",
      ]);
      expect(await about(customer, placed.orderId, false)).toHaveLength(1);
      expect(await about(team, placed.orderId, false)).toHaveLength(1);
    });

    it("emails the team at the owner's address when none is set", async () => {
      const placed = await order(freshAddress("mona"));
      const [theirs] = await about(OWNER_ENV.ADMIN_EMAIL, placed.orderId);
      expect(theirs?.Subject).toBe(`New order ${String(placed.number)}: EGP 69,500`);
    });

    it("sends nothing twice when the same event comes again", async () => {
      const customer = freshAddress("mona");
      const placed = await order(customer);
      await waitForEmails(customer);
      const sent = await settled(placed.orderId, "success");

      await getContainer()
        .resolve(Modules.EVENT_BUS)
        .emit({ name: "order.placed", data: { id: placed.orderId } });
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      expect(await emailsTo(customer)).toHaveLength(1);
      expect(await notificationsOf(placed.orderId)).toEqual(sent);
      expect(sent.map((n) => n.idempotency_key).sort()).toEqual([
        `order.placed:${placed.orderId}`,
        `order.placed:${placed.orderId}:team`,
      ]);
    });

    it("places the order with SMTP down, and the job sends its emails once SMTP is back", async () => {
      gate.open = false;
      const customer = freshAddress("mona");
      const placed = await order(customer);
      expect(placed.number).toBeGreaterThan(0);
      const failed = await settled(placed.orderId, "failure");
      expect(failed.map((n) => n.status)).toEqual(["failure", "failure"]);
      expect(await emailsTo(customer)).toEqual([]);

      gate.open = true;
      await resendFailedEmailsJob(getContainer());
      expect(await waitForEmails(customer)).toHaveLength(1);
      // The same notifications, sent now.
      const sent = await settled(placed.orderId, "success");
      expect(sent.map((n) => n.id).sort()).toEqual(failed.map((n) => n.id).sort());
      expect(await resendFailedEmails(getContainer())).toBe(0);
    });

    // The review of phase 8 of feature 005: with the database away for a moment, nothing is kept that the
    // job could send again.
    it("comes again when Medusa could not even keep it, and still goes once", async () => {
      const container = getContainer();
      const keep = jest.spyOn(container.resolve(Modules.NOTIFICATION), "createNotifications");
      const away = () => keep.mockRejectedValueOnce(new Error("connection terminated"));
      const customer = freshAddress("mona");
      away();
      const placed = await order(customer);
      await until(
        () => Promise.resolve(keep.mock.calls.length),
        (times) => times > 0,
      );
      expect(await notificationsOf(placed.orderId)).toEqual([]);
      away();
      await expect(sendOrderPlaced(container, placed.orderId)).rejects.toThrow("terminated");
      await sendOrderPlaced(container, placed.orderId);
      expect(await waitForEmails(customer)).toHaveLength(1);
      expect(await settled(placed.orderId, "success")).toHaveLength(2);

      const link = { email: freshAddress("mona"), locale: "en", key: "key", next: null } as const;
      away();
      await expect(sendSignInLink(container, { ...link, save: null })).rejects.toThrow(
        "terminated",
      );
      expect(await sendSignInLink(container, { ...link, save: null })).toBe(true);
      expect(await waitForEmails(link.email)).toHaveLength(1);
      keep.mockRestore();
    });

    it("leaves failures older than 24 hours", async () => {
      gate.open = false;
      const customer = freshAddress("mona");
      const placed = await order(customer);
      await settled(placed.orderId, "failure");
      gate.open = true;

      const tomorrow = Date.now() + 25 * 3_600_000;
      expect(await resendFailedEmails(getContainer(), tomorrow)).toBe(0);
      expect(await about(customer, placed.orderId, false)).toEqual([]);
      expect((await notificationsOf(placed.orderId)).map((n) => n.status)).toEqual([
        "failure",
        "failure",
      ]);
    });

    it("keeps a failure that fails again for the next run", async () => {
      gate.open = false;
      const placed = await order(freshAddress("mona"));
      await settled(placed.orderId, "failure");
      expect(await resendFailedEmails(getContainer())).toBe(0);
      expect((await notificationsOf(placed.orderId)).map((n) => n.status)).toEqual([
        "failure",
        "failure",
      ]);
    });
  },
});
