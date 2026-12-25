import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { refuse } from "../../../../../lib/bag-answers";
import type { CodeRemoved } from "../../../../../lib/bag-codes";
import {
  allows,
  CODE_TRIES_ADDRESS,
  CODE_TRIES_BAG,
  type LimitCache,
  record,
} from "../../../../../lib/limits";
import { type BagCheck, planBagCheck } from "../../../../../workflows/bag-check";
import { BAG_WAIT } from "../../../../../lib/bag-wait";
import { answerBag, answerChecked, checkBag, clientAddress } from "../answer-bag";

const AskCode = z.object({ code: z.string().max(100) }).strict();

type Outcome = { refused: CodeRemoved } | { checked: BagCheck };

/**
 * Applies the shopper's one code, replacing theirs (contracts/store-api.md "coupon", FR-030, FR-048).
 * A bag gets 10 tries in 10 minutes and an address 50, against guessing codes. Under the bag's
 * lock, the reasons come first (FR-031): a code that cannot be used is refused, with its minimum
 * when that is why, and the bag is left as it was. Otherwise the bag check applies it with the same
 * plan, Medusa works out the discount and the check rounds it to the pound (research R12).
 */
export async function POST(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  const body = AskCode.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const cartId = req.params.id as string;
  const who = clientAddress(req);
  const cache = req.scope.resolve<LimitCache>(Modules.CACHE);
  const tries = [
    [CODE_TRIES_BAG, cartId],
    [CODE_TRIES_ADDRESS, who],
  ] as const;
  for (const [limit, key] of tries) {
    if (!(await allows(cache, limit, key))) {
      refuse(res, "too_many_tries");
      return;
    }
  }
  for (const [limit, key] of tries) await record(cache, limit, key);
  const code = body.data.code.trim().toUpperCase();
  const outcome = await req.scope.resolve(Modules.LOCKING).execute(
    cartId,
    async (): Promise<Outcome> => {
      const plan = await planBagCheck(req.scope, cartId, code);
      const removed = plan.codes.removed;
      if (plan.found && removed !== null) return { refused: removed };
      return { checked: (await checkBag(req, cartId, code, plan)).result };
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
