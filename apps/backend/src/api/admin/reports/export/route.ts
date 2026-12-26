import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { egyptDay } from "../../../../lib/egypt-days";
import { readReport } from "../../../../lib/report-orders";
import { reportCsv } from "../../../../lib/reports";
import { ReportQuery } from "../validators";

/**
 * "Download CSV" (contracts/admin-api.md "Reports", FR-044): the same figures as the page's, as a file
 * for a spreadsheet, named with its days.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const period = ReportQuery.safeParse(req.query);
  if (!period.success) {
    refuse(res, "invalid");
    return;
  }
  const { from, to } = period.data;
  const csv = reportCsv(
    await readReport(req.scope, { from, to }),
    { from, to },
    egyptDay(new Date()),
  );
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader(
    "content-disposition",
    `attachment; filename="casamia-report-${from}-to-${to}.csv"`,
  );
  res.setHeader("cache-control", "no-store");
  res.status(200).send(csv);
}
