import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deleteLook, saveLook } from "../../../../lib/looks";
import type { SetLookBody } from "../validators";

/** Changes a look; its pins are replaced by the ones sent. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetLookBody>,
  res: MedusaResponse,
): Promise<void> {
  const { id } = req.params as { id: string };
  res.json({ look: await saveLook(req.scope, req.validatedBody, id) });
}

/** Deletes a look, with its pins and its photo. */
export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const { id } = req.params as { id: string };
  await deleteLook(req.scope, id);
  res.json({ id, object: "look", deleted: true });
}
