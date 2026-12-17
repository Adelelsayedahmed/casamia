import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { saveLook, shownLooks } from "../../../lib/looks";
import type { SetLookBody } from "./validators";

/** Every look, shown or hidden, in the owner's order (data-model.md D14). */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  res.json({ looks: await shownLooks(req.scope) });
}

/** Adds a look after the others. */
export async function POST(
  req: AuthenticatedMedusaRequest<SetLookBody>,
  res: MedusaResponse,
): Promise<void> {
  res.json({ look: await saveLook(req.scope, req.validatedBody) });
}
