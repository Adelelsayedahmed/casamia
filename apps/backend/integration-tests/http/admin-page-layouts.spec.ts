import { beforeEach, expect, it, jest } from "@jest/globals";
import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import placeOrderParts from "../../src/migration-scripts/place-order-parts";
import { hire } from "../accounts";
import { type HttpClient, openShop, type Shop } from "../helpers";

// Feature 005, FR-006: where our parts stand on Medusa's orders list and order page, for everybody:
// a layout saved once, which gives way to the owner's own (src/migration-scripts/place-order-parts.ts).
jest.setTimeout(240_000);

interface Layout {
  default_configuration: { configuration: { widgets: Record<string, { order: number }> } } | null;
}

/** As on a new database, before the script ran. */
async function forget(container: MedusaContainer) {
  const settings = container.resolve(Modules.SETTINGS);
  const saved = await settings.listLayoutConfigurations({ is_system_default: true });
  await settings.deleteLayoutConfigurations(saved.map(({ id }) => id));
}

medusaIntegrationTestRunner({
  testSuite: ({ api: runnerApi, getContainer }) => {
    const api = runnerApi as HttpClient;
    let shop: Shop;
    let sales: Awaited<ReturnType<typeof hire>>;
    const orders = async (zone: string) => {
      const { data } = await api.get<Layout>(`/admin/layouts/${zone}/configuration`, sales.as);
      const widgets = data.default_configuration?.configuration.widgets ?? {};
      // The database doesn't keep how the names were written, and the page goes by the numbers.
      return Object.entries(widgets)
        .map(([id, { order }]): [string, number] => [id, order])
        .sort(([, a], [, b]) => a - b);
    };

    beforeEach(async () => {
      shop = await openShop(getContainer(), api);
      sales = await hire(api, shop, "sales");
      await forget(getContainer());
    });

    it("puts ours above Medusa's list, and under Medusa's summary on an order, for everybody", async () => {
      expect(await orders("order.list")).toEqual([]);
      await placeOrderParts({ container: getContainer() });
      expect(await orders("order.list")).toEqual([["core:OrderListTable", 1]]);
      expect(await orders("order.details")).toEqual([
        ["core:OrderPaymentSection", 1],
        ["core:OrderFulfillmentSection", 2],
        ["core:MetadataSection", 3],
        ["core:JsonViewSection", 4],
      ]);
    });

    it("leaves a layout the owner saved for everybody as it is", async () => {
      await api.post(
        "/admin/layouts/order.list/configuration",
        { is_default: true, configuration: { widgets: { "core:OrderListTable": { order: 0 } } } },
        shop.admin,
      );
      await placeOrderParts({ container: getContainer() });
      expect(await orders("order.list")).toEqual([["core:OrderListTable", 0]]);
      expect(await orders("order.details")).toHaveLength(4);
    });
  },
});
