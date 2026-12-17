import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { customSizePriceWorkflow } from "../../../workflows/custom-size-price";
import type { AskCustomSizePriceBody } from "./validators";

/**
 * The price of a custom size, worked out here and nowhere else (FR-018, contracts/pricing.md), or
 * that the size is outside the rule's limits. Never cached: the rule and prices may change.
 */
export async function POST(
  req: MedusaStoreRequest<AskCustomSizePriceBody>,
  res: MedusaResponse,
): Promise<void> {
  const { result } = await customSizePriceWorkflow(req.scope).run({ input: req.validatedBody });
  res.setHeader("cache-control", "no-store");
  res.json(
    result.status === "priced"
      ? {
          status: "priced",
          amount: result.amountEgp,
          currency_code: "egp",
          tax_inclusive: true,
        }
      : { status: "outside_limits" },
  );
}
