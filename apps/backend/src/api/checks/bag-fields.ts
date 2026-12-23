import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

/**
 * Medusa's own `POST /store/carts` and `POST /store/carts/:id` save a bag's email and address, but
 * never codes or the bag's metadata: the shopper's code goes only through `coupon`, and the bag's
 * metadata keeps it for the shop (data-model.md D27; review of PR #34, finding 10).
 *
 * Mounted without `methods`, so it answers before Medusa checks the body; it then also sees the
 * paths below its matcher and every method, which it leaves alone.
 */
export function bagFields(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const body = (req.body ?? {}) as Record<string, unknown>;
  if (req.path === "/" && req.method === "POST" && ("promo_codes" in body || "metadata" in body)) {
    res.status(400).json({
      code: "invalid",
      message: "Codes and the bag's metadata can't be set here",
    });
    return;
  }
  next();
}
