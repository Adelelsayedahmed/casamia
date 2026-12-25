import { MedusaError, Modules } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { createRemoteLinkStep, dismissRemoteLinkStep } from "@medusajs/medusa/core-flows";
import { checkRule, readProducts } from "../../lib/sized-products";
import { CUSTOM_SIZE_MODULE } from "../../modules/custom-size";
import type CustomSizeModuleService from "../../modules/custom-size/service";

interface PickRule {
  product_id: string;
  /** Null for none: only the standard sizes are sold. */
  rule_id: string | null;
}

/** Checks that the product can take the rule; gives the rule it has now. */
const checkPickStep = createStep(
  "check-custom-size-rule",
  async ({ product_id, rule_id }: PickRule, { container }) => {
    const [product] = await readProducts(container, [product_id]);
    if (product === undefined) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Product with id: ${product_id} was not found`,
      );
    }
    if (rule_id !== null) {
      if (product.product_detail?.sold_as === "from_stock") {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          "This product is sold from stock, so it can't take custom sizes. In Casamia details, " +
            "set it to Made to order first.",
        );
      }
      const rules = container.resolve<CustomSizeModuleService>(CUSTOM_SIZE_MODULE);
      checkRule(product, await rules.retrieveCustomSizeRule(rule_id));
    }
    return new StepResponse({ current: product.custom_size_rule?.id ?? null });
  },
);

/** Gives a product its custom size rule, or none (FR-014). Undone together if a step fails. */
export const pickCustomSizeRuleWorkflow = createWorkflow(
  "pick-custom-size-rule",
  (input: PickRule) => {
    const { current } = checkPickStep(input);
    const links = transform({ input, current }, ({ input, current }) => {
      const link = (ruleId: string | null) =>
        ruleId === null
          ? []
          : [
              {
                [Modules.PRODUCT]: { product_id: input.product_id },
                [CUSTOM_SIZE_MODULE]: { custom_size_rule_id: ruleId },
              },
            ];
      return { old: link(current), picked: link(input.rule_id) };
    });
    dismissRemoteLinkStep(links.old);
    createRemoteLinkStep(links.picked);
    return new WorkflowResponse(input.rule_id);
  },
);
