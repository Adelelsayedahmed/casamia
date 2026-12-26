import { toE164 } from "@casamia/phone";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { addConsultation, consultationList } from "../../../lib/consultations";
import { answerConsultation } from "./answer";
import { AddConsultation, ListConsultations } from "./validators";

/**
 * The Consultations page's list and calendar (feature 005, contracts/admin-api.md "Consultations"):
 * waiting first, with the places left at each time of the days asked for.
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const query = ListConsultations.safeParse(req.query);
  if (!query.success) {
    refuse(res, "invalid");
    return;
  }
  res.json(await consultationList(req.scope, query.data));
}

/** One the team adds by hand, for someone who called or wrote (US4 scenario 7). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = AddConsultation.safeParse(req.body);
  if (!body.success) {
    const { issues } = body.error;
    refuse(res, issues.every(({ path }) => path[0] === "email") ? "bad_email" : "invalid");
    return;
  }
  const mobile = await toE164(body.data.mobile);
  if (mobile === null) {
    refuse(res, "bad_mobile");
    return;
  }
  const { teamNote, ...given } = body.data;
  const by = req.auth_context.actor_id;
  const added = await addConsultation(req.scope, { ...given, mobile, team_note: teamNote, by });
  answerConsultation(res, added, 201);
}
