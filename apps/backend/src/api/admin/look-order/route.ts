import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { shownLooks } from "../../../lib/looks";
import { LOOK_MODULE } from "../../../modules/look";
import type LookModuleService from "../../../modules/look/service";
import type { SetLookOrderBody } from "../looks/validators";

/** Saves the order of the looks; the first shown one is the homepage's banner. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetLookOrderBody>,
  res: MedusaResponse,
): Promise<void> {
  const ids = req.validatedBody.look_ids;
  const service = req.scope.resolve<LookModuleService>(LOOK_MODULE);
  const known = (await service.listLooks({}, { select: ["id"], take: null })).map(({ id }) => id);
  if ([...ids].sort().join() !== known.sort().join()) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "The looks have changed since the page was opened: send every look once. Reload the page.",
    );
  }
  await service.orderLooks(ids);
  res.json({ looks: await shownLooks(req.scope) });
}
