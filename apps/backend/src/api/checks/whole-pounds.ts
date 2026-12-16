import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { piasterAmounts } from "../../lib/money";

export const WHOLE_POUNDS = "Prices are whole pounds";

/**
 * Refuses an admin write with an EGP price in piasters, before anything is saved (FR-003,
 * research R5). Every price shown and charged is a whole number of pounds.
 */
export function wholePounds(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  if (piasterAmounts(req.body).length > 0) {
    next(new MedusaError(MedusaError.Types.INVALID_DATA, WHOLE_POUNDS));
    return;
  }
  next();
}
