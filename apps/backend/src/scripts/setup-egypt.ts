import type { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { setupCategories } from "../setup/categories";
import { setupDeliveryZones } from "../setup/delivery-zones";
import { setupOwner } from "../setup/owner";
import { setupRegionAndTax } from "../setup/region-tax";
import { Report } from "../setup/report";
import { setupStore } from "../setup/store";

/**
 * The Egypt setup (FR-022, FR-023, research.md R12): run with `medusa exec` after the migrations.
 * Idempotent: every record is found by its natural key and created only when missing.
 */
export default async function setupEgypt({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const report = new Report(logger);

  const { storeId, channelId, publishableToken } = await setupStore(container, report);
  await setupRegionAndTax(container, report, storeId);
  await setupDeliveryZones(container, report, channelId);
  await setupCategories(container, report);
  await setupOwner(container, report);

  logger.info(
    `[setup-egypt] done: ${report.created.length} created, ${report.existed.length} already there.`,
  );
  logger.info(`[setup-egypt] MEDUSA_PUBLISHABLE_KEY=${publishableToken}`);
}
