import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../lib/bag-answers";

/**
 * Medusa's own money buttons are closed for the team (feature 004, contracts/admin-api.md, research
 * R8): "Capture payment", a new payment collection and "Mark as paid" answer 403
 * `use_casamia_panel`, so every payment is recorded on the "Casamia order" panel with its way and
 * day.
 *
 * Mounted without `methods`, as `closed` is: it then also sees the paths below its matcher, which
 * stay open.
 */
export function useCasamiaPanel(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): void {
  if (req.path === "/" && req.method === "POST") {
    refuse(res, "use_casamia_panel");
    return;
  }
  next();
}
