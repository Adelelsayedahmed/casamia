import type { MedusaResponse, MedusaStoreRequest } from "@medusajs/framework/http";
import { feeRows, readGovernorateFees } from "../../../lib/delivery-fees";

/**
 * The 27 governorates with their fees, for checkout (contracts/store-api.md "Checkout"); `fee: null`
 * means delivery there cannot be booked online (FR-011).
 */
export async function GET(req: MedusaStoreRequest, res: MedusaResponse): Promise<void> {
  res.json({ fees: feeRows(await readGovernorateFees(req.scope)) });
}
