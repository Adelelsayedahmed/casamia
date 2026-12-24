import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { egyptDay } from "../../../../lib/egypt-days";
import { newsletterCsv, subscribedRows } from "../../../../lib/newsletter";

/**
 * "Download CSV" (contracts/admin-api.md, FR-040): the subscribed addresses, oldest first, as
 * `email,language,date`, named with today's day in Egypt.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const csv = newsletterCsv(await subscribedRows(req.scope));
  res.setHeader("content-type", "text/csv; charset=utf-8");
  res.setHeader(
    "content-disposition",
    `attachment; filename="casamia-newsletter-${egyptDay(new Date())}.csv"`,
  );
  res.setHeader("cache-control", "no-store");
  res.status(200).send(csv);
}
