import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";

/**
 * A Medusa store route the shop does not use answers as if it did not exist (contracts/store-api.md
 * "Medusa routes closed"; research R3, R7, R8, R12): pieces are added only through `bag-lines`,
 * codes only through `coupon`, orders placed only through `place`, and an order is read only with
 * its key.
 *
 * Mounted without `methods`, so it runs before Medusa's own checks of the body: it then also sees
 * the paths below its matcher (`…/line-items/:line_id` stays open) and every method.
 */
export function closed(...methods: string[]) {
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction): void => {
    if (req.path === "/" && methods.includes(req.method)) {
      res.status(404).json({ code: "not_found", message: "Not found" });
      return;
    }
    next();
  };
}
