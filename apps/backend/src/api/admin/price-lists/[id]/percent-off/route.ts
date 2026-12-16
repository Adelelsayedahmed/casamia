import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { percentOffWorkflow } from "../../../../../workflows/percent-off";
import type { SetPercentOffBody } from "./validators";

/**
 * Fills the chosen variants' sale prices in this sale price list from a percentage (data-model.md
 * D13). Answers how many prices were added and changed, with each new amount.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetPercentOffBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const { result } = await percentOffWorkflow(req.scope).run({
    input: { price_list_id: id, ...req.validatedBody },
  });
  res.json({
    created: result.create.length,
    updated: result.update.length,
    prices: [...result.create, ...result.update].map(({ variant_id, amount }) => ({
      variant_id,
      amount,
    })),
  });
}
