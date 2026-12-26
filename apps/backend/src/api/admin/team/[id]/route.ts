import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { changePerson, teamList } from "../../../../lib/team";
import { ChangePerson } from "../validators";

/** Another role, or switched off or on (feature 005, contracts/admin-api.md "Team"). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = ChangePerson.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const refused = await changePerson(req.scope, {
    ...body.data,
    id: req.params.id as string,
    by: req.auth_context.actor_id,
  });
  if (refused !== null) {
    refuse(res, refused);
    return;
  }
  res.json({ people: await teamList(req.scope) });
}
