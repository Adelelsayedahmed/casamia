import type { MedusaContainer } from "@medusajs/framework/types";
import { CUSTOM_SIZE_MODULE } from "../../modules/custom-size";
import type CustomSizeModuleService from "../../modules/custom-size/service";
import type { SeedReport } from "./report";

// The starting custom size rules (data-model.md "Already decided"; Adel, 15 Dec 2026). They are
// added once per database, also to one seeded before feature 002: the seed adds them when there
// has never been a rule. Deleted rules stay in the table marked as deleted, so a rule the owner
// deletes never comes back, and the owner's edits stay.
export const STARTING_RULES = [
  {
    name: "Sofa",
    measure: "volume",
    price_method: "straight_line",
    length_min_cm: 130,
    length_max_cm: 320,
    width_min_cm: 75,
    width_max_cm: 120,
    height_min_cm: 65,
    height_max_cm: 100,
  },
  {
    name: "Mattress",
    measure: "area",
    price_method: "next_size_up",
    length_min_cm: 70,
    length_max_cm: 300,
    width_min_cm: 70,
    width_max_cm: 300,
    height_min_cm: null,
    height_max_cm: null,
  },
] as const;

export async function ensureSizeRules(
  container: MedusaContainer,
  report: SeedReport,
): Promise<void> {
  const rules = container.resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE);
  const ever = await rules.listCustomSizeRules({}, { take: 1, withDeleted: true });
  if (ever.length > 0) return;
  await rules.createCustomSizeRules([...STARTING_RULES]);
  for (const { name } of STARTING_RULES) report.add(`custom size rule "${name}"`);
}
