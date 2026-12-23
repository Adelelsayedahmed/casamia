import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { refuse } from "../../../../../lib/bag-answers";
import type { CodeRemoved } from "../../../../../lib/bag-codes";
import { type BagCheck, planBagCheck } from "../../../../../workflows/bag-check";
import { answerBag, answerChecked, BAG_WAIT, checkBag } from "../answer-bag";

const AskCode = z.object({ code: z.string().max(100) }).strict();

type Outcome = { refused: CodeRemoved } | { checked: BagCheck };

/**
 * Applies the shopper's one code, replacing theirs (contracts/store-api.md "coupon", FR-030, FR-048).
 * Under the bag's lock, the reasons come first (FR-031): a code that cannot be used is refused, with
 * its minimum when that is why, and the bag is left as it was. Otherwise the bag check applies it,
 * Medusa works out the discount and the check rounds it to the pound (research R12).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const body = AskCode.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const cartId = req.params.id as string;
  const code = body.data.code.trim().toUpperCase();
  const outcome = await req.scope.resolve(Modules.LOCKING).execute(
    cartId,
    async (): Promise<Outcome> => {
      const plan = await planBagCheck(req.scope, cartId, code);
      const removed = plan.codes.removed;
      if (plan.found && removed !== null) return { refused: removed };
      return { checked: (await checkBag(req, cartId, code)).result };
    },
    { timeout: BAG_WAIT },
  );
  if ("refused" in outcome) {
    const { reason, minOrder } = outcome.refused;
    refuse(res, reason, reason === "below_minimum" ? { min_order: minOrder } : {});
    return;
  }
  await answerChecked(req, res, cartId, outcome.checked);
}

/** Takes the shopper's code off the bag; a free-delivery offer stays while it fits. */
export async function DELETE(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  await answerBag(req, res, null);
}
