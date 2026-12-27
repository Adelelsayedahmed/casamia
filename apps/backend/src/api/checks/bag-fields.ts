import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../lib/bag-answers";
import { CONTROL_IN_NOTE } from "../../lib/typed-text";

/** Whether any text in it has a character the database can't keep, as deep as it goes. */
const unkeepable = (value: unknown): boolean =>
  typeof value === "string"
    ? CONTROL_IN_NOTE.test(value)
    : typeof value === "object" && value !== null && Object.values(value).some(unkeepable);

/**
 * Medusa's own `POST /store/carts` and `POST /store/carts/:id` save a bag's email and address, but
 * never codes or the bag's metadata: the shopper's code goes only through `coupon`, and the bag's
 * metadata keeps it for the shop (data-model.md D27; review of PR #34, finding 10). A text with a
 * control character is refused here: the database can't keep some of them, and Medusa answers 500.
 *
 * Mounted without `methods`, so it answers before Medusa checks the body; it then also sees the
 * paths below its matcher and every method, which it leaves alone.
 */
export function bagFields(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (req.path !== "/" || req.method !== "POST") {
    next();
    return;
  }
  if ("promo_codes" in body || "metadata" in body) {
    refuse(res, "invalid", { message: "Codes and the bag's metadata can't be set here" });
    return;
  }
  if (unkeepable(body)) {
    refuse(res, "invalid");
    return;
  }
  next();
}
