import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { CUSTOM_SIZE_MODULE } from "../../../modules/custom-size";
import type CustomSizeModuleService from "../../../modules/custom-size/service";
import { readRules, shown } from "./rules";
import type { SetCustomSizeRuleBody } from "./validators";

/** Every rule by name, each with how many products use it (FR-012). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ custom_size_rules: await readRules(req.scope) });
}

/** Adds a rule; no product uses it yet. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetCustomSizeRuleBody>,
  res: MedusaResponse,
): Promise<void> {
  const rules = req.scope.resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE);
  const rule = await rules.createCustomSizeRules(req.validatedBody);
  res.json({ custom_size_rule: shown({ ...rule, products: [] }) });
}
