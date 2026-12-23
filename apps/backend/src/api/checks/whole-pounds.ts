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

/**
 * The same check for amounts our own routes name (feature 003, codes and offers): a fixed code's
 * `value` and any `minOrder`. Medusa's validator would otherwise answer in its own words.
 */
export function wholePoundFields(
  req: MedusaRequest,
  _res: MedusaResponse,
  next: MedusaNextFunction,
) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const amounts = [body.minOrder, body.kind === "amount" ? body.value : undefined];
  if (amounts.some((amount) => typeof amount === "number" && !Number.isInteger(amount))) {
    next(new MedusaError(MedusaError.Types.INVALID_DATA, WHOLE_POUNDS));
    return;
  }
  next();
}
