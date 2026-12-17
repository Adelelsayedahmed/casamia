import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils";
import {
  createStep,
  createWorkflow,
  StepResponse,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { PRODUCT_FIELDS, type ProductRecord } from "../../lib/sized-products";
import { type CustomSizeRequest, planCustomSizePrice } from "./plan";

/** Reads the product's rule, sizes and current prices, and works out the price. */
export const priceCustomSizeStep = createStep(
  "price-custom-size",
  async (request: CustomSizeRequest, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    // Prices as the shop shows them: those of the region that sells in pounds (the seed's Egypt).
    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id"],
      filters: { currency_code: "egp" },
    });
    // Read as unknown first: Medusa's generated types (.medusa/types) are not there on every
    // computer, and do not know the links.
    const regionRecords: unknown[] = regions;
    const [region] = regionRecords as ({ id: string } | undefined)[];
    const { data } = await query.graph({
      entity: "product",
      fields: [...PRODUCT_FIELDS, "variants.calculated_price.calculated_amount"],
      filters: { id: request.product_id },
      context: {
        variants: {
          calculated_price: QueryContext({ region_id: region?.id, currency_code: "egp" }),
        },
      },
    });
    const records: unknown[] = data;
    return new StepResponse(planCustomSizePrice(request, (records as ProductRecord[])[0]));
  },
);

/** The price of a custom size, or "outside the limits" (contracts/pricing.md). */
export const customSizePriceWorkflow = createWorkflow(
  "custom-size-price",
  (request: CustomSizeRequest) => new WorkflowResponse(priceCustomSizeStep(request)),
);
