import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { pickCustomSizeRuleWorkflow } from "../../../../../workflows/custom-size-rule";
import type { PickCustomSizeRuleBody } from "./validators";

/** Gives the product a custom size rule, or none; refused with the reason when it cannot take it. */
export async function POST(
  req: AuthenticatedMedusaRequest<PickCustomSizeRuleBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const { rule_id } = req.validatedBody;
  await pickCustomSizeRuleWorkflow(req.scope).run({ input: { product_id: id, rule_id } });
  res.json({ rule_id });
}
