// A saved address is checked as checkout checks it (data-model.md D17, `CustomerAddress.metadata`
// building, floor, apartment and landmark): Medusa's `/store/customers/me/addresses` keeps any
// address, so the shop's rules run first.
import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../lib/bag-answers";
import { wrongAddress } from "../../lib/checkout-details";

export async function savedAddress(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const fields = await wrongAddress(req.body ?? null);
  if (fields.length > 0) {
    refuse(res, "details", { fields });
    return;
  }
  next();
}
