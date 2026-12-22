// The Egypt seed (FR-007, FR-008, research R9). Run it with `pnpm --filter @casamia/backend seed`.
// Safe to run any number of times: each step finds its records by a stable key (handle, name,
// ISO code) and adds only what is missing. The starting categories, delivery zones and Arabic
// names are set up on a new database only (T216, `seed-note.ts`); every run makes sure the
// store, its channel and key, the Egypt region, the Workshop and the owner's login exist. VAT and
// the shared option "Fabric" are added when the store has none (feature 002, research R6, D9), and
// the starting custom size rules when it has never had one.
import type { ExecArgs, Logger, MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { ensureCategories } from "../workflows/seed/ensure-categories";
import { ensureDeliveryZones } from "../workflows/seed/ensure-delivery-zones";
import { ensureFabricOption } from "../workflows/seed/ensure-fabric-option";
import { ensureOwner, type OwnerCredentials } from "../workflows/seed/ensure-owner";
import { ensurePublishableKey } from "../workflows/seed/ensure-publishable-key";
import { ensureRegion } from "../workflows/seed/ensure-region";
import { ensureSalesChannel } from "../workflows/seed/ensure-sales-channel";
import { ensureShippingProfiles } from "../workflows/seed/ensure-shipping-profiles";
import { ensureSizeRules } from "../workflows/seed/ensure-size-rules";
import { ensureStockLocation } from "../workflows/seed/ensure-stock-location";
import { ensureStore } from "../workflows/seed/ensure-store";
import { ensureTaxRegion } from "../workflows/seed/ensure-tax-region";
import { ensureCategoryTranslations } from "../workflows/seed/ensure-translations";
import { SeedReport } from "../workflows/seed/report";
import { ensureSeedNote, isNewDatabase } from "../workflows/seed/seed-note";

export interface SeedResult {
  /** What this run added; empty when everything was already there. */
  created: string[];
  /** The storefront's publishable key (MEDUSA_PUBLISHABLE_KEY). */
  publishableKey: string;
}

/** The owner's credentials, or an error naming every missing setting. Checked before any write. */
export function ownerCredentials(
  env: Readonly<Record<string, string | undefined>>,
): OwnerCredentials {
  const email = env.ADMIN_EMAIL?.trim() ?? "";
  const password = env.ADMIN_PASSWORD ?? "";
  const missing = [
    ...(email === "" ? ["ADMIN_EMAIL"] : []),
    ...(password.trim() === "" ? ["ADMIN_PASSWORD"] : []),
  ];
  if (missing.length > 0) {
    throw new Error(
      `The seed needs the owner's account: set ${missing.join(", ")} in apps/backend/.env. ` +
        "Nothing was changed.",
    );
  }
  return { email, password };
}

export async function runSeed(
  container: MedusaContainer,
  env: Readonly<Record<string, string | undefined>>,
): Promise<SeedResult> {
  const owner = ownerCredentials(env);
  const logger = container.resolve<Logger>(ContainerRegistrationKeys.LOGGER);
  const report = new SeedReport();

  const storeId = await ensureStore(container, report);
  const newDatabase = await isNewDatabase(container, storeId);
  const channelId = await ensureSalesChannel(container, report, storeId);
  const publishableKey = await ensurePublishableKey(container, report, channelId);
  const locationId = await ensureStockLocation(container, report, storeId, channelId);
  if (newDatabase) {
    // Each step adds only what is missing, so a first run that stopped half-way is finished by
    // the next one without adding anything twice.
    await ensureDeliveryZones(container, report, locationId);
    const categoryIds = await ensureCategories(container, report);
    await ensureCategoryTranslations(container, report, categoryIds);
  }
  await ensureSeedNote(container, report, storeId);
  // After the note: a first run that stopped early has no Egypt region, so the next run finishes
  // it (isNewDatabase).
  const regionId = await ensureRegion(container, report, storeId);
  // VAT is added once, also to a store seeded before feature 002 (ensure-tax-region.ts).
  await ensureTaxRegion(container, report, regionId);
  // The fabric library, also for a store seeded before feature 002 (ensure-fabric-option.ts).
  await ensureFabricOption(container, report);
  // The Sofa and Mattress rules, once per database (ensure-size-rules.ts).
  await ensureSizeRules(container, report);
  // Every product can be delivered, also those made before feature 003 (ensure-shipping-profiles.ts).
  await ensureShippingProfiles(container, report);
  await ensureOwner(container, report, owner);

  if (report.created.length === 0) {
    logger.info("[seed] nothing to add: the store is already set up.");
  } else {
    logger.info(`[seed] added ${String(report.created.length)}: ${report.created.join("; ")}`);
  }
  logger.info(`[seed] MEDUSA_PUBLISHABLE_KEY=${publishableKey}`);
  return { created: report.created, publishableKey };
}

/** Entry point for `medusa exec ./src/scripts/seed.ts`. */
export default async function seed({ container }: ExecArgs): Promise<void> {
  await runSeed(container, process.env);
}
