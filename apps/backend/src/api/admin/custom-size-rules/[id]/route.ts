import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { checkRule, readProducts } from "../../../../lib/sized-products";
import { CUSTOM_SIZE_MODULE } from "../../../../modules/custom-size";
import type CustomSizeModuleService from "../../../../modules/custom-size/service";
import { productIds, readRule, shown } from "../rules";
import type { SetCustomSizeRuleBody } from "../validators";

/**
 * Changes a rule; its products follow at once. A rule that starts to measure something else (a
 * height it did not need before) is refused while one of its products cannot take it.
 */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCustomSizeRuleBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  const current = await readRule(req.scope, id);
  if (req.validatedBody.measure !== current.measure) {
    for (const product of await readProducts(req.scope, productIds(current))) {
      checkRule(product, req.validatedBody, { later: true });
    }
  }
  const rules = req.scope.resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE);
  const rule = await rules.updateCustomSizeRules({ id, ...req.validatedBody });
  res.json({ custom_size_rule: shown({ ...rule, products: current.products ?? null }) });
}

/**
 * Deletes a rule no product uses; one in use answers 409. The row is kept as deleted, so the seed
 * knows the starting rules were added once (workflows/seed/ensure-size-rules.ts).
 */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const { id } = req.params as { id: string };
  const used = productIds(await readRule(req.scope, id)).length;
  if (used > 0) {
    // Answered here: Medusa's own 409 replaces the message with one about retrying.
    res.status(409).json({
      type: "conflict",
      message: `Used by ${String(used)} ${used === 1 ? "product" : "products"}`,
    });
    return;
  }
  await req.scope
    .resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE)
    .softDeleteCustomSizeRules([id]);
  res.json({ id, object: "custom_size_rule", deleted: true });
}
