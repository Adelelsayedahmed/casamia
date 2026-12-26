import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../lib/bag-answers";
import { addPerson, teamList } from "../../../lib/team";
import { AddPerson } from "./validators";

/** Everyone on the team (feature 005, contracts/admin-api.md "Team"). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ people: await teamList(req.scope) });
}

/** Adds a person with their role and emails their invitation. */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const body = AddPerson.safeParse(req.body);
  if (!body.success) {
    refuse(
      res,
      body.error.issues.every(({ path }) => path[0] === "email") ? "bad_email" : "invalid",
    );
    return;
  }
  const refused = await addPerson(req.scope, { ...body.data, by: req.auth_context.actor_id });
  if (refused !== null) {
    refuse(res, refused);
    return;
  }
  res.status(201).json({ people: await teamList(req.scope) });
}
