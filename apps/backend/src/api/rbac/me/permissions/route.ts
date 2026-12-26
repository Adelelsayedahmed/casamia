import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MENU } from "../../../../lib/access";
import { refuse } from "../../../../lib/bag-answers";
import { staffOf } from "../../../../lib/staff";

const NAMES = { owner: "Owner", sales: "Sales", workshop: "Workshop" } as const;

/** What the dashboard shows the person signed in (feature 005, research R2). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const person = await staffOf(req.scope, req.auth_context.actor_id);
  if (person === null) {
    refuse(res, "signed_out");
    return;
  }
  const { role } = person;
  res.json({
    permissions: MENU[role],
    roles: [{ id: role, name: NAMES[role] }],
    covered_roles: [],
  });
}
