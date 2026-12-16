import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { batchPriceListPricesWorkflow } from "@medusajs/medusa/core-flows";
import {
  type PercentOffPlan,
  type PercentOffRequest,
  type PriceListRecord,
  planPercentOff,
  type VariantRecord,
} from "./plan";

/** Reads the price list and the chosen variants' prices, and works out the sale prices. */
export const planPercentOffStep = createStep(
  "plan-percent-off",
  async (request: PercentOffRequest, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const { data: lists } = await query.graph({
      entity: "price_list",
      fields: ["id", "type", "prices.id", "prices.currency_code", "prices.price_set_id"],
      filters: { id: request.price_list_id },
    });
    const { data: variants } = await query.graph({
      entity: "product_variant",
      fields: [
        "id",
        "title",
        "product.title",
        "price_set.id",
        "price_set.prices.id",
        "price_set.prices.amount",
        "price_set.prices.currency_code",
        "price_set.prices.price_list_id",
        "price_set.prices.rules_count",
      ],
      filters: { id: request.variant_ids },
    });
    // Read as unknown first: Medusa's generated types (.medusa/types) do not know the links.
    const listRecords: unknown[] = lists;
    const variantRecords: unknown[] = variants;
    return new StepResponse(
      planPercentOff(
        request,
        (listRecords as PriceListRecord[])[0],
        variantRecords as VariantRecord[],
      ),
    );
  },
);

/**
 * "% off" on a sale price list (data-model.md D13): the chosen variants' sale prices, worked out
 * from their regular prices and added to the list, or replacing the list's own price.
 */
export const percentOffWorkflow = createWorkflow("percent-off", (request: PercentOffRequest) => {
  const plan = planPercentOffStep(request);
  const data = transform({ request, plan }, ({ request, plan }) => ({
    id: request.price_list_id,
    create: plan.create,
    update: plan.update,
    delete: [] as string[],
  }));
  batchPriceListPricesWorkflow.runAsStep({ input: { data } });
  return new WorkflowResponse<PercentOffPlan>(plan);
});
