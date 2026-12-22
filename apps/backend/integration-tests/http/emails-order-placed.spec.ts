import { createServer, connect, type Socket } from "node:net";
import { afterAll, beforeAll, beforeEach, expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import resendFailedEmailsJob from "../../src/jobs/resend-failed-emails";
import { pageKeyFor } from "../../src/lib/order-key";
import { resendFailedEmails } from "../../src/lib/send-email";
import {
  addStocked,
  type HttpClient,
  openShop,
  OWNER_ENV,
  placeBag,
  readyBag,
  setFees,
  type Shop,
} from "../helpers";
import { type Email, emailsTo, freshAddress, waitForEmails } from "../mailpit";

// T044: the emails of a placed order (contracts/emails.md, research R9, FR-027, FR-028, D24).
jest.setTimeout(300_000);

// The backend sends through a gate in front of Mailpit, which a test closes to make SMTP refuse
// the emails and opens again for the retry job. Set before the test runner reads the settings.
const MAILPIT_PORT = Number(process.env.SMTP_PORT);
const GATE_PORT = 1027;
process.env.SMTP_PORT = String(GATE_PORT);
const gate = { open: true };
const sockets = new Set<Socket>();
const server = createServer((client) => {
  if (!gate.open) {
    client.destroy();
    return;
  }
  const mailpit = connect(MAILPIT_PORT, process.env.SMTP_HOST);
  for (const socket of [client, mailpit]) {
    sockets.add(socket);
    socket.on("close", () => sockets.delete(socket));
    socket.on("error", () => {
      client.destroy();
      mailpit.destroy();
    });
  }
  client.pipe(mailpit).pipe(client);
});

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(GATE_PORT, resolve));
});
afterAll(async () => {
  for (const socket of sockets) socket.destroy();
  await new Promise((resolve) => server.close(resolve));
});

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
