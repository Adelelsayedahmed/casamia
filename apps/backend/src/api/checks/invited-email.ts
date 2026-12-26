import type {
  AuthenticatedMedusaRequest,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { Modules } from "@medusajs/framework/utils";
import { refuse } from "../../lib/bag-answers";

/**
 * An account is always the address the owner invited (feature 005, research R3): Medusa lets the
 * person type another one while accepting. Both the email they send and the one they just chose a
 * password for must be the invitation's. A link that ended is left for Medusa to refuse. Runs after
 * Medusa's `authenticate`, so the request carries who chose the password.
 */
export async function invitedEmail(
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction,
): Promise<void> {
  const invite = await req.scope
    .resolve(Modules.USER)
    .validateInviteToken(req.query.token as string)
    .catch(() => null);
  if (invite === null) {
    next();
    return;
  }
  const { auth_context } = req as AuthenticatedMedusaRequest;
  const identity = await req.scope
    .resolve(Modules.AUTH)
    .retrieveAuthIdentity(auth_context.auth_identity_id, { relations: ["provider_identities"] });
  const { email = invite.email } = req.body as { email?: unknown };
  const ways = identity.provider_identities as { entity_id: string }[];
  const given = [email, ...ways.map((made) => made.entity_id)];
  // Letter for letter: it is the name they sign in with from now on.
  if (given.some((address) => address !== invite.email)) {
    refuse(res, "invited_email");
    return;
  }
  next();
}
