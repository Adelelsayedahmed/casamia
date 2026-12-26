import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { readReport } from "../../../lib/report-orders";
import { ReportQuery } from "./validators";

/**
 * The "Reports" page's figures for a period, worked out now and kept nowhere
 * (contracts/admin-api.md "Reports", FR-042, FR-043). The Owner's only.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const period = ReportQuery.safeParse(req.query);
  if (!period.success) {
    refuse(res, "invalid");
    return;
  }
  res.json(await readReport(req.scope, period.data));
}
