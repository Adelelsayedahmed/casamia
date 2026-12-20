import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { readBagView } from "../../../../lib/bag-view";
import { bagCheckWorkflow } from "../../../../workflows/bag-check";

/**
 * Checks the bag and answers it (contracts/store-api.md `BagView`), in the asked language; a bag
 * that does not exist or was ordered answers `not_found`. Never cached.
 */
export async function answerBag(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const cartId = req.params.id as string;
  const { result } = await bagCheckWorkflow(req.scope).run({ input: { cart_id: cartId } });
  if (!result.found) {
    refuse(res, "no_bag");
    return;
  }
  res.setHeader("cache-control", "no-store");
  res.json(await readBagView(req.scope, cartId, result.lines, req.locale));
}
