import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { feeRows, readGovernorateFees } from "../../../lib/delivery-fees";
import { setDeliveryFeesWorkflow } from "../../../workflows/delivery-fees";
import type { SetDeliveryFeesBody } from "./validators";

/** The 27 governorates with their fees (contracts/admin-api.md "Delivery fees"). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ fees: feeRows(await readGovernorateFees(req.scope)) });
}

/** Saves the fees sent; answers all 27 again. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetDeliveryFeesBody>,
  res: MedusaResponse,
): Promise<void> {
  await setDeliveryFeesWorkflow(req.scope).run({ input: { fees: req.validatedBody.fees } });
  res.json({ fees: feeRows(await readGovernorateFees(req.scope)) });
}
