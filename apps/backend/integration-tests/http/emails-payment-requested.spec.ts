import { expect, it, jest } from "@jest/globals";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import { resendFailedEmails } from "../../src/lib/send-email";
import {
  addPriced,
  type HttpClient,
  openShop,
  placeLines,
  requestIn,
  requestPayment,
  setFees,
} from "../helpers";
import { emailsTo, freshAddress, waitForEmails } from "../mailpit";
import { useGate } from "../smtp-gate";

// Feature 004, contracts/emails.md, FR-022, FR-028: "Payment requested" is sent again when SMTP
// refused it, but never for a link that stopped working meanwhile.
jest.setTimeout(300_000);

const gate = useGate(1031);

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;

    it("sends again only the link that still works", async () => {
      const shop = await openShop(getContainer(), api);
      await setFees(api, shop, { "eg-alx": 1_500 });
      const { variantId } = await addPriced(api, shop, "Sahel sofa", 83_658);
      const customer = freshAddress("karim");
      const team = freshAddress("team");
      await api.post("/admin/casamia-settings", { ordersEmail: team }, shop.admin);
      const placed = await placeLines(api, shop, [{ variantId }], { email: customer });
      // The order's own emails go first, so only the requests' fail.
      await waitForEmails(customer);
      await waitForEmails(team);

      const failed = async () =>
        (
          (await getContainer()
            .resolve(Modules.NOTIFICATION)
            .listNotifications(
              { resource_id: placed.orderId, template: "payment-requested" },
              { select: ["status"] },
            )) as unknown as { status: string }[]
        ).filter((n) => n.status === "failure").length;
      const ask = async (amount: number, expected: number) => {
        const { link } = requestIn((await requestPayment(api, shop, placed.orderId, amount)).data);
        const until = Date.now() + 20_000;
        while ((await failed()) < expected && Date.now() < until) {
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        expect(await failed()).toBe(expected);
        return link;
      };
      gate.open = false;
      await ask(20_000, 1);
      const newer = await ask(25_547, 2);
      gate.open = true;

      expect(await resendFailedEmails(getContainer())).toBe(1);
      const sent = (await emailsTo(customer)).filter((e) => e.HTML.includes("/pay/"));
      expect(sent.map((e) => e.HTML.includes(newer))).toEqual([true]);
    });
  },
});
