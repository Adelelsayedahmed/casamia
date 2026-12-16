import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { createProductOptionsWorkflow } from "@medusajs/medusa/core-flows";
import { FABRIC_OPTION } from "../../lib/fabric-option";
import type { SeedReport } from "./report";

// The fabric library (data-model.md D9) is Medusa's shared product option "Fabric": each value is
// a fabric, and products link the option and tick the fabrics they offer. The seed adds it with no
// fabrics when the store has no shared option of that name, so a store seeded before feature 002
// gets it on its next run; the owner adds the fabrics.

export async function ensureFabricOption(
  container: MedusaContainer,
  report: SeedReport,
): Promise<void> {
  const existing = await container
    .resolve(Modules.PRODUCT)
    .listProductOptions({ title: FABRIC_OPTION, is_exclusive: false }, { take: 1 });
  if (existing.length > 0) return;
  await createProductOptionsWorkflow(container).run({
    input: { product_options: [{ title: FABRIC_OPTION, values: [], is_exclusive: false }] },
  });
  report.add(`shared option "${FABRIC_OPTION}"`);
}
