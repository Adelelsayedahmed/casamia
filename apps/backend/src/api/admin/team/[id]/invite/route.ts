import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../../lib/bag-answers";
import { inviteAgain, teamList } from "../../../../../lib/team";

/** A new invitation for someone still invited; the old link stops (contracts/admin-api.md "Team"). */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const refused = await inviteAgain(req.scope, {
    id: req.params.id as string,
    by: req.auth_context.actor_id,
  });
  if (refused !== null) {
    refuse(res, refused);
    return;
  }
  res.json({ people: await teamList(req.scope) });
}
