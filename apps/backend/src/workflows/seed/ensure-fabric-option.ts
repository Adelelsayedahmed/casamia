import type { MedusaContainer } from "@medusajs/framework/types";
import { createProductOptionsWorkflow } from "@medusajs/medusa/core-flows";
import { rememberFabricOption, saveFabricOptionId } from "../../lib/fabric-library";
import { FABRIC_OPTION } from "../../lib/fabric-option";
import type { SeedReport } from "./report";

// The fabric library (data-model.md D9) is Medusa's shared product option "Fabric": each value is
// a fabric, and products link the option and tick the fabrics they offer. The store remembers its
// id (Adel, 19 Dec 2026), so the owner may rename it. The seed adds it with no fabrics when the
// store has none, so a store seeded before feature 002 gets it on its next run; the owner adds the
// fabrics.

export async function ensureFabricOption(
  container: MedusaContainer,
  report: SeedReport,
): Promise<void> {
  if ((await rememberFabricOption(container)) !== undefined) return;
  const { result } = await createProductOptionsWorkflow(container).run({
    input: { product_options: [{ title: FABRIC_OPTION, values: [], is_exclusive: false }] },
  });
  await saveFabricOptionId(container, (result[0] as { id: string }).id);
  report.add(`shared option "${FABRIC_OPTION}"`);
}
