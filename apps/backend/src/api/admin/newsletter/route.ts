import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { newsletterPage } from "../../../lib/newsletter";
import { ListSignups } from "./validators";

/**
 * The "Newsletter" page's list (contracts/admin-api.md, FR-040): every address, newest first, with
 * its language, the day it signed up and when it unsubscribed; with how many there are and how many
 * are subscribed.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const query = ListSignups.safeParse(req.query);
  if (!query.success) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Offset or limit is not right");
  }
  res.json(await newsletterPage(req.scope, query.data.offset, query.data.limit));
}
