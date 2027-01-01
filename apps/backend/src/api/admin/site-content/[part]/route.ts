import { isPart } from "@casamia/site-content";
import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { refuse } from "../../../../lib/bag-answers";
import { savedPart, savePart } from "../../../../lib/site-content";
import { SavePart } from "../validators";

/**
 * Saves one part of the homepage (feature 005, contracts/admin-api.md "Homepage content") or one of
 * the shop's pages (feature 006, contracts/pages.md).
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse): Promise<void> {
  const part = req.params.part as string;
  if (!isPart(part)) {
    refuse(res, "no_part");
    return;
  }
  const body = SavePart.safeParse(req.body);
  if (!body.success) {
    refuse(res, "invalid");
    return;
  }
  const { value = null, version } = body.data;
  const by = req.auth_context.actor_id;
  const notSaved = await savePart(req.scope, { part, value, version, by });
  if (notSaved === null) {
    res.json(await savedPart(req.scope, part));
    return;
  }
  const { refusal, ...why } = notSaved;
  // One thing missing is said at once; the page shows each beside its field.
  const [first] = "missing" in why ? why.missing : [];
  refuse(res, refusal, { ...(first === undefined ? {} : { message: first.message }), ...why });
}
