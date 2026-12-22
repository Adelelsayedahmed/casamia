import type { MedusaContainer } from "@medusajs/framework/types";
import { giveDefaultProfile } from "../../lib/shipping-profile";
import type { SeedReport } from "./report";

// Feature 003, research R5: products made before feature 003 get the default shipping profile, so
// every piece can be delivered (lib/shipping-profile.ts).
export async function ensureShippingProfiles(
  container: MedusaContainer,
  report: SeedReport,
): Promise<void> {
  const given = await giveDefaultProfile(container);
  if (given.profileMade) report.add("default shipping profile");
  if (given.products > 0) {
    report.add(
      `default shipping profile for ${String(given.products)} product${given.products === 1 ? "" : "s"}`,
    );
  }
}
